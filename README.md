# IMACASA PC12 — Inspección visual de defectos asistida por IA (estación Inyectado)

Reto PBL **IMACASA** · *Ingeniería de la IA* · Instituto Kriete de Ingeniería y Ciencias

| | |
|---|---|
| **Equipo** | Mesa — `Equipo_2_Subgroup3` (G2), Subgroup 3 |
| **Integrantes** | Roberto Iglesias · Jafet Rosales · Andrés Marroquín |
| **Estación** | PC12 — Inyectado (con diseño de integración para PC08 Enderezado y PC10 Montaje) |
| **Repositorio** | https://github.com/Rciat05/PBL_Imacasa |
| **Túnel público (demo)** | `https://judge-habitat-unwed.ngrok-free.dev` *(activo solo mientras corre el contenedor y ngrok en la PC del equipo)* |
| **Credenciales de la demo** | usuario `admin` · contraseña `imacasa2026` *(solo para la demo del curso; en producción se leen de variables de entorno)* |

> **Regla de honestidad de este README:** todo número viene de una prueba real. Lo que no se implementó está marcado como **DEFINIDO, NO IMPLEMENTADO** y se explica el plan. Lo que depende de datos que aún no tenemos está marcado como pendiente de confirmar.

---

## 0. Resumen: rúbrica → estado

| Criterio (peso) | Estado | Dónde |
|---|---|---|
| API en Docker + túnel (20) | **Implementado** | §1 |
| Demo de visión por computadora (15) | **Implementado (modo `c`)**, con limitaciones declaradas | §2 |
| Prácticas MLOps (20) | CI **implementado**; versionado de modelo **parcial**; DVC/MLflow, despliegue sin caída y reentrenamiento **definidos, no implementados** | §3 |
| Plan de 6 meses (15) | **Definido** | §4 |
| Esquema de implementación en planta (10) | **Definido** | §5 |
| Estimación de datos para producción (10) | **Definido** (supuestos explícitos) | §6 |
| Arquitectura e integración PC08/PC10/PC12 (5) | **Definido**; solo PC12 implementada | §7 |
| Calidad de repo y reporte (5) | Ver §8; el reporte ejecutivo para IMACASA se entrega aparte | §8 |

---

## 1. API de inferencia en Docker + túnel

**Stack:** FastAPI + Uvicorn, Python 3.11, Docker. Autenticación HTTP Basic.

### Endpoints

| Método y ruta | Auth | Respuesta |
|---|---|---|
| `GET /health` | No | `200` `{"status":"ok"}` |
| `GET /info` | Basic | `401` sin credenciales. `200` con `equipo`, `estacion`, `version`, `modo`, `modelo`, `timestamp` |
| `POST /predict` | Basic | `multipart/form-data`, campo `file` (imagen JPG/PNG). Ver contrato abajo |

**Respuesta de `/predict` (modo `c`):**

```json
{
  "verdict": "DEFECTO",
  "confidence": 0.66,
  "mode": "c",
  "image_size": [640, 640],
  "inference_ms": 481.0,
  "detections": [
    {"bbox": [x, y, w, h], "score": 0.66, "label": "burr"}
  ]
}
```

- `verdict`: `"OK"` o `"DEFECTO"`. Regla: **DEFECTO si hay al menos una caja con score ≥ `CONF_THRESHOLD` (0.25)**; si no, OK.
- `confidence`: en DEFECTO es el score máximo; en OK es `1 − (score máximo bajo el umbral)`. **Es una heurística, no una probabilidad calibrada.**
- `detections`: solo en modos `b` y `c`. `label` solo en modo `c`. `bbox` en píxeles de la imagen enviada, formato `[x, y, w, h]`.
- Errores: `401` credenciales; `400` archivo vacío o no es imagen; `413` > 15 MB; `422` falta el campo `file`.
- Las fotos de celular se corrigen por orientación EXIF antes de inferir.

> El valor de `inference_ms` del ejemplo (≈481 ms) es el medido por nosotros en CPU, dentro del contenedor, con una foto de 12 MP (`IMG_2160`). En una GPU T4 (Kaggle) el modelo tardó ≈11 ms por imagen de 640×640.

### Cómo ejecutarla

```bash
cd api-imacasa-pc12
docker build -t imacasa-pc12 .
docker run -d --name contenedor-pc12 -p 8000:8000 imacasa-pc12
ngrok http 8000        # túnel público

curl -i  https://<url>/health
curl -i  https://<url>/info                                  # 401
curl -u admin:imacasa2026 https://<url>/info                 # 200 + JSON
curl -u admin:imacasa2026 -F "file=@foto.jpg" https://<url>/predict
```

### Variables de entorno

| Variable | Defecto | Uso |
|---|---|---|
| `MODE` | `c` en Docker (`b` en código) | `a` = pass/fail · `b` = detección sin clase · `c` = detección + clase |
| `MODEL_BACKEND` | `yolo` en Docker, `stub` en código | `stub` = respuesta fija de prueba (CI) |
| `CONF_THRESHOLD` | `0.25` | Umbral de confianza |
| `MODEL_PATH` | `weights/best.pt` | Ruta de los pesos |
| `API_USER` / `API_PASSWORD` | `admin` / `imacasa2026` | Credenciales |

### Pruebas de contrato

`pytest` (18 pruebas): `/health`, `/info` con y sin auth, `/predict` sin auth, credenciales malas, archivo no imagen, archivo vacío, campo faltante, contrato de salida para los modos `a`/`b`/`c` × `OK`/`DEFECTO`, y el postproceso del modelo. Las pruebas usan el **stub** a propósito (no requieren PyTorch).

---

## 2. Demo de visión por computadora

### Alcance declarado: **modo `c`** (detección, clasificación y localización)

Tres clases de defecto en la zona del mango (inyectado):

| Clase | Significado (definición del equipo) |
|---|---|
| `burr` | Exceso de material / rebaba / deformación por material sobrante |
| `dent` | Golpes, rayones y muescas en el polímero |
| `rust` | Óxido en las partes de hierro visibles (p. ej. remaches) |

### Pipeline

`foto → validación y orientación (Pillow) → modelo YOLO11s → postproceso (umbral 0.25, ordenar por score, veredicto por imagen) → JSON`

### Datos

Fotos tomadas con celular por estudiantes durante una visita a IMACASA; la empresa no entregó más imágenes. Fondo y luz **no controlados**.

| | |
|---|---|
| Imágenes totales | 358 (283 fotos originales; 75 aparecen duplicadas por *augmentation* de Roboflow) |
| Tamaño | Todas 640×640 (exportadas por Roboflow con bordes negros) |
| Etiquetas | Cajas (equipo, en Roboflow). Los polígonos se convirtieron a cajas con `script/prepare_defect_dataset.py` |
| Imágenes sin defecto | **3** (todas en *train*) |

**División sin fuga de datos:** se vuelve a dividir 70/15/15 **agrupando por foto original** (todas las copias de una foto quedan juntas). La división de Roboflow original tenía 37 fotos repartidas entre conjuntos. Ver `splits.csv` (trazabilidad). *Limitación:* no tenemos `machete_id`, así que fotos distintas del mismo machete pueden caer en conjuntos distintos.

| Conjunto | Imágenes | burr | dent | rust |
|---|---|---|---|---|
| train | 251 | 165 | 367 | 137 |
| valid | 54 | 35 | 77 | 31 |
| test | 53 | 34 | 73 | 31 |

El test equivale a **43 fotos originales** (10 aparecen dos veces).

### Entrenamiento

YOLO11s (Ultralytics 8.4.226), *fine-tuning* desde pesos preentrenados, Kaggle GPU T4: `imgsz=640`, hasta 100 épocas con *early stopping* (se detuvo en la 94; mejor época: 74), `AdamW`, `lr0=0.0005`, `batch=16`, aumentos geométricos suaves (`fliplr/flipud 0.5`, `degrees 15`, `scale 0.25`, `translate 0.1`) y color moderado. Sin `shear`, `perspective` ni `erasing`.

### Resultados reales (conjunto *test*, 53 imágenes)

Métricas estándar de Ultralytics (umbral mínimo de evaluación):

| | Precisión | Recall | mAP50 | mAP50-95 |
|---|---|---|---|---|
| **Todas** | 0.518 | 0.585 | 0.499 | 0.261 |
| burr | 0.545 | 0.529 | 0.522 | 0.222 |
| dent | 0.515 | 0.452 | 0.345 | 0.121 |
| rust | 0.495 | 0.774 | 0.630 | 0.439 |

Con el umbral de operación **0.25** (matriz de confusión, nivel caja):

| Clase | Aciertos | Escapados | Falsas alarmas |
|---|---|---|---|
| burr | 20 / 34 | 14 | 24 |
| dent | 36 / 73 | 37 | 41 |
| rust | 25 / 31 | 4 | 35 |

- Casi no hay confusión entre clases (2 `rust` marcados como `burr`). El error dominante es **no detectar** (55 cajas) y **falsas alarmas** (100 cajas).
- **Nivel imagen:** con umbral 0.25, 50 de las 53 imágenes de test reciben veredicto `DEFECTO` (94%; 40 de 43 fotos originales). Con 0.15 → 98%, con 0.35 → 89%, con 0.50 → 74%.

> **Lo que estas cifras NO demuestran:** el test no contiene ninguna pieza `OK`, así que **no medimos cuántas piezas buenas se marcarían como defecto**. Dado que hay más falsas alarmas que aciertos a nivel de caja, el riesgo de rechazar piezas buenas es alto y está sin cuantificar. Además, 53 imágenes son pocas: las cifras son indicativas, no definitivas. No hay que presentarlas como la precisión final del sistema.

### Ejemplos de la demo

| Caso | Imagen | Resultado |
|---|---|---|
| **DEFECTO** (acierto) | `IMG_2756` (test) | La API devolvió `DEFECTO`, confianza 0.6566, con 7 cajas `burr` (scores de 0.26 a 0.66). Latencia 302 ms en CPU dentro de Docker. |
| **OK** (no logrado) | `IMG_2190` (train; sin defecto etiquetado) | La API devolvió **`DEFECTO`** (confianza 0.4701): 1 caja `dent` de 25×12 px en la punta del mango. **No tenemos un caso `OK` demostrable**: esta pieza ni siquiera es independiente (está en entrenamiento). Puede ser una falsa alarma o un defecto sin etiquetar; solo QA puede confirmarlo. |
| **Falla honesta** | `IMG_2161`, `IMG_2189`, `IMG_2268` | El modelo **no detectó nada** aunque tienen defecto etiquetado |

**Falla honesta 1: defectos que no detecta — causa.** Son fotos a distancia del mango completo en las que el defecto ocupa unos **6 a 12 píxeles** de 640 (rebaba en la unión con la hoja) o es una muesca en la punta del mango junto a otra rebaba diminuta (`IMG_2268`). Con fotos de celular reducidas a 640×640, esos defectos casi desaparecen. También explica que `IMG_2160` (mismo estilo de foto, con una rebaba minúscula) devolviera `OK` en la API. **Esto respalda la propuesta de captura controlada** (§5): cámara fija y cercana, mejor resolución sobre la zona del mango.

**Falla honesta 2: falsa alarma sobre una pieza sin defecto etiquetado.** `IMG_2190` (una de las 3 únicas imágenes sin defecto, incluso vista en el entrenamiento) recibió veredicto `DEFECTO`. Es evidencia directa del riesgo que ya señalaba la matriz de confusión (100 falsas alarmas frente a 81 aciertos): sin más piezas buenas, el sistema tiende a marcar de más. El piloto debe calibrar el umbral con piezas `OK` reales (§4).

### Limitaciones declaradas

1. Dataset pequeño (≈283 fotos originales), casi sin piezas `OK` (3).
2. Defectos pequeños + imágenes reducidas a 640×640.
3. Fotos de celular con fondo oxidado y luz no controlada: el modelo puede aprender el fondo.
4. Test de 53 imágenes (43 originales), sin `machete_id`.
5. No se mide desfase ni dimensiones: existe un prototipo de segmentación del mango (`handle`) del equipo para medición geométrica, **no integrado en la API** (sus scripts no están incluidos en este repositorio).
6. Licencia: Ultralytics se distribuye bajo AGPL-3.0; un despliegue comercial requiere licencia empresarial o una alternativa permisiva (ver §4).

---

## 3. Prácticas de MLOps

### 3.1 CI/CD — **IMPLEMENTADO**

GitHub Actions (`.github/workflows/ci.yml`) en cada *push* a `main` y *pull request*:

1. Linter (`ruff`).
2. Pruebas de contrato (`pytest`, con el stub, sin PyTorch).
3. Build de la imagen Docker **con el modelo real**.
4. *Smoke test* del contenedor: `/health` y `/info` (comprueba que el modelo carga).

Evidencia: pestaña **Actions** del repo (última ejecución en verde).

### 3.2 Versionado de modelo y datos — **PARCIAL**

Implementado:
- Los pesos (`weights/best.pt`) se versionan en git (19 MB) junto con `weights/MODEL_CARD.json` (hash `sha256`, arquitectura, dataset, división, hiperparámetros, métricas y limitaciones).
- `GET /info` devuelve `modelo` con el prefijo del hash (`yolo11s-defectos-v4 (sha256:965fe064)`), por lo que **se puede saber con qué modelo se respondió**.
- El dataset se reconstruye con `script/prepare_defect_dataset.py` y `splits.csv` registra el conjunto de cada foto.

**DEFINIDO, NO IMPLEMENTADO:**
- **DVC** (almacenamiento remoto en Drive/S3) para datos y pesos, y **MLflow** para experimentos, con una etiqueta de versión por modelo.
- **Trazabilidad veredicto → datos/modelo:** guardar en PostgreSQL, por inferencia, `station_id`, `model_sha`, `conf_threshold`, hash de la imagen original y el veredicto; la imagen en MinIO. Hoy el veredicto no se persiste.

### 3.3 Despliegue sin tumbar el servicio — **DEFINIDO, NO IMPLEMENTADO**

`docker compose` con *healthcheck*:
1. Construir la imagen nueva con etiqueta de versión (`imacasa-pc12:vX`).
2. Levantar el contenedor nuevo en otro puerto y esperar a que `/health` y `/info` respondan.
3. Cambiar el proxy a la versión nueva; mantener la anterior viva unos minutos.
4. Si algo falla, el *rollback* es volver a apuntar a la imagen anterior (sigue disponible por etiqueta).

### 3.4 Política de reentrenamiento — **DEFINIDA, NO IMPLEMENTADA** (aún no existe un flujo de datos de planta)

| Elemento | Definición |
|---|---|
| **Disparador** | (a) ≥ 100 piezas nuevas (valor propuesto) etiquetadas por QA; (b) la tasa de defecto o la confianza se desvían de la línea base más de un umbral durante 3 turnos consecutivos (valor propuesto); (c) cambio de lote de resina, molde, cámara o iluminación |
| **Etiquetado (humano en el lazo)** | Las piezas con confianza baja o veredicto discutido se envían a revisión de QA; QA etiqueta cajas y clase en la herramienta acordada; cada etiqueta se guarda con `machete_id` |
| **Sin fuga de datos** | Se divide **por machete físico** (y se reserva un lote/máquina completo para *test*); el *augmentation* se aplica solo a *train*; el *test* queda congelado y solo crece con piezas nuevas que nunca se usaron para entrenar |
| **Champion / challenger** | El modelo nuevo (*challenger*) se evalúa en el *test* congelado y en **modo sombra** (corre en paralelo sin decidir) contra el actual (*champion*). Se promueve solo si mejora recall de defectos sin aumentar falsas alarmas más de un margen acordado |
| **Rollback** | El champion anterior queda etiquetado en el registro (hash + imagen Docker); volver a él es cambiar la etiqueta de despliegue |
| **Monitoreo** | Distribución de confianza, tasa de defecto por turno/lote/estación, porcentaje de piezas de baja confianza enviadas a revisión manual, latencia y errores de la API |

---

## 4. Plan de desarrollo a 6 meses

**Transición:** demo (hoy) → piloto en PC12 (meses 1–4) → operación PC12 y extensión a PC10 y PC08 (meses 5–6).

| Mes | Fase y objetivo | Responsables | Entregables |
|---|---|---|---|
| **1** | Levantamiento y diseño | Equipo del proyecto + Calidad y Producción de IMACASA | Lista de defectos y tolerancias acordada; KPIs (recall de defectos, rechazo falso, tiempo de inspección); diseño de cabina y cuna; órdenes de compra |
| **2** | Instalación y captura controlada | Equipo + Mantenimiento de IMACASA (montaje, energía, red) | Estación PC12 instalada; protocolo de captura; primera tanda de piezas OK y defectuosas con `machete_id` |
| **3** | Modelo v1 y plataforma | Equipo + TI de IMACASA (servidor) | Modelo v1 con datos controlados; API en el nodo edge; PostgreSQL + MinIO; interfaz conectada; **modo sombra** (no decide) |
| **4** | Piloto en línea (PC12) | Equipo + inspectores de Calidad | Informe de piloto (recall y rechazo falso); umbral calibrado con piezas OK; CI/CD, DVC y MLflow operativos; despliegue sin caída |
| **5** | Refinamiento | Equipo + Calidad | Modelo v2 reentrenado con piezas de planta; módulo de medición de desfase y dimensiones; diseño de PC10 |
| **6** | Estabilización y extensión | Equipo + Producción + TI | PC12 en operación; pilotos en PC10 y PC08; informe final contra KPIs; manual y capacitación |

### Hardware y software: justificación y precios de referencia (USD)

| Componente | Por qué este componente en planta | Referencia / Respaldo | Rango por estación (USD) |
|---|---|---|---|
| Cámara industrial 5 MP, GigE, *global shutter* | Pieza detenida; 2448×2048 px da ≈ 0.08 mm/px; GigE tolera cables largos y ruido eléctrico; *global shutter* evita desenfoque | [Edmund Optics – Basler ace2](https://www.edmundoptics.com/f/basler-ace2-gige-cameras/39707/) | 492 – 650 |
| Lente C-mount 16 mm (5 MP) | Campo de visión ≈ 196×164 mm a ≈ 480 mm de distancia | [Commonlands – 16mm 5MP](https://commonlands.com/products/16mm-c-mount-lens-5mp-cil523?no_redirect=true) | 149 |
| Iluminación LED industrial 24V (difusa / rasante / *backlight*) | Cada defecto se ve con un esquema distinto: óxido y color, golpes y flujo, silueta y rebaba | [VisionDatum – MV Lights](https://shop.visiondatum.com/products/j-custom-uv-ir-machine-vision-lights) | 106 – 150 |
| Nodo edge con GPU (Jetson Orin Nano Super + SSD NVMe) | Inferencia local, sin depender de internet ni de su latencia | [Seeed Studio – Orin Nano](https://www.seeedstudio.com/NVIDIAr-Jetson-Orintm-Nano-Super-Developer-Kit-Bundle.html) (+ NVMe/fuente) | 450 – 530 |
| Cabina opaca, cuna con tope, monitor táctil y cableado Ethernet Cat6 | Fondo y luz controlados, repetibilidad de posición y conexión cableada inmune a ruido RF/WiFi | Estimación de fabricación/integración local | 350 – 500 |
| **Subtotal hardware por estación** | | | **≈ 1,547 – 1,979** |
| **Subtotal hardware (3 estaciones: PC12, PC10, PC08)** | Réplica en las 3 estaciones de la línea | | **≈ 4,641 – 5,937** |
| Servidor on-premise compartido | PostgreSQL (registro), MinIO (imágenes) e interfaz web | Estimación de equipo local/servidor de planta | 1,500 – 4,000 |

**Software:** FastAPI, Docker, PostgreSQL, MinIO, React, DVC y MLflow son de código abierto (licencia USD 0). El modelo YOLO11 se distribuye bajo AGPL-3.0: un uso comercial requiere licencia empresarial de Ultralytics (pendiente de confirmar) o cambiar a una alternativa de licencia permisiva.

### Costos por rubro (3 estaciones y 1 servidor, piloto/primer año)

| Rubro | Qué incluye | Estimación (USD) | Respaldo / Supuesto |
|---|---|---|---|
| Equipo | 3 estaciones (PC12, PC10, PC08) + servidor on-premise | 6,141 – 9,937 | Enlaces de hardware arriba + estimación servidor |
| Instalación | Montaje mecánico, cableado eléctrico y Ethernet Cat6, puesta en marcha | ≈ 614 – 1,491 | Supuesto 10–15 % sobre hardware de estaciones |
| Software | Stack open-source ($0); licencia comercial del modelo si aplica | 0 – 600 / año | Pendiente de confirmar con Ultralytics / alternativa abierta |
| Personal | Ingeniería del equipo (160 h × $15/h) + validación/etiquetado QA en planta (80 h × $8/h) | ≈ 3,040 | Horas estimadas del piloto; tarifas por validar con IMACASA |
| Mantenimiento | Limpieza óptica, recalibración, reemplazo de luces/cables y soporte | ≈ 464 – 594 / año | Supuesto 10 % anual sobre hardware de estaciones |

> Los porcentajes de instalación y mantenimiento son supuestos de ingeniería sujetos a cotización formal en planta; las horas y tarifas de personal son estimaciones de referencia para el piloto.

### Qué necesita aportar IMACASA

- Acceso a piezas defectuosas y *scrap* de PC12, y autorización para provocar defectos controlados en el set-up.
- Tiempo del personal de QA para validar veredictos y etiquetar (pendiente de confirmar).
- Espacio, energía, red y un punto de disparo (sensor/PLC) en PC12.
- Un servidor o PC dentro de la red de planta, y una persona de contacto para tolerancias y cambios de lote.

### Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Pocos datos y casi sin piezas OK | Captura controlada desde el mes 2; modo sombra antes de decidir |
| Defectos muy pequeños | Cámara cercana de mayor resolución, recortes del mango, captura repetible en cuna |
| Rechazos falsos (piezas buenas marcadas como defecto) | Calibrar umbral con OK reales; revisión manual de baja confianza |
| Fondo y luz variables | Cabina opaca, fondo mate y tres esquemas de iluminación |
| Licencia AGPL de Ultralytics en uso comercial | Licencia empresarial o evaluar alternativa permisiva antes del piloto |
| Cambio de lote/resina | Disparador de reentrenamiento y monitoreo de deriva |

---

## 5. Esquema de implementación en planta (PC12)

```
  Operador QA
      │ 1. coloca el machete en la cuna
      ▼
┌───────────────────────── Cabina opaca PC12 ──────────────────────────┐
│  Cámara cenital 5 MP + lente 16 mm        Luz difusa │ rasante │ backlight │
│  Cuna con tope mecánico y regla de escala                           │
└────────────────────────────┬─────────────────────────────────────────┘
                     GigE    │  2. sensor/PLC dispara cámara y luces
                             ▼
                 Nodo edge (GPU): FastAPI + modelo
                             │  3. veredicto OK / DEFECTO + cajas
                  ┌──────────┴───────────┐
                  ▼                      ▼
        Monitor táctil en PC12      Red de planta ──► Servidor on-premise
        (veredicto en segundos)                      PostgreSQL (registro) · MinIO (imágenes)
                                                     Interfaz web: tablero y historial (QA y supervisores)
```

- **Operación:** el operador de QA coloca la pieza, el sistema captura y devuelve el veredicto en segundos; con `DEFECTO` la pieza va a revisión/retrabajo y queda registrada.
- **Ubicación:** junto a la salida de la máquina inyectora de PC12, dentro de la cabina; el monitor táctil a la altura del operador.
- **Captura:** pieza inmóvil, 2 caras, 3 esquemas de iluminación en secuencia; escala objetivo ≈ 0.08 mm/px (supuesto a confirmar).
- **Visualización:** pantalla local de PC12 y tablero web multi-estación con historial filtrable por estación, fecha y defecto.
- **Conexión:** el nodo edge opera sin depender de internet; los resultados se envían por la red de la planta al servidor central. El túnel de ngrok solo sustituye esto durante la demo.

---

## 6. Estimación de datos para producción (PC12)

**Punto de partida (real):** 283 fotos originales; `burr` 234 · `dent` 517 · `rust` 199 cajas en total; 3 imágenes sin defecto; mAP50 en test: `rust` 0.63, `burr` 0.52, `dent` 0.35.

**Fundamento.**
- **Detección supervisada:** la guía de Ultralytics recomienda ≥ 1,500 imágenes y ≥ 10,000 instancias por clase para un rendimiento óptimo; con defectos escasos esa cifra es difícil, por lo que se parte de *fine-tuning* y se amplía con piezas rechazadas en operación.
- **Anomalías (MVTec AD vs supervisado):** los métodos del tipo de PatchCore se entrenan **solo con piezas OK** (el benchmark MVTec AD sigue ese protocolo) y mantienen buen desempeño con entre 1 y 50 muestras normales. Son la opción para defectos de superficie difíciles de enumerar (flujo, huellas, color), que hoy no cubrimos. Un detector supervisado exige ejemplos etiquetados de cada defecto.
- **Tamaño del defecto:** `burr` mide 6–12 px en nuestras imágenes de 640 px, por lo que la captura controlada de mayor resolución importa más que el número de fotos.
- **Desbalance:** casi todo el dataset actual es defectuoso; en producción dominarán las piezas OK, así que se necesitan piezas OK de **varios lotes, colores de resina y turnos**.

**Propuesta (supuestos del equipo, por validar con IMACASA).** Se supone **un defecto de ese tipo por machete defectuoso** (conservador) y 1 cara capturada por pieza para el piloto.

| Defecto | Variabilidad | Machetes defectuosos a capturar (piloto) | Argumento |
|---|---|---|---|
| `burr` | Media; longitud variable sobre borde conocido | 300 | Defecto pequeño; se compensa con captura cercana |
| `dent` | Alta; forma y tamaño muy variables | 500 | Es la clase más débil (mAP50 0.35) y la más variable |
| `rust` | Alta en forma y tono; buen contraste de color | 250 | Mejor clase actual; menor necesidad relativa |
| Piezas **OK** (compartidas) | Varios lotes, resinas y turnos | 600 – 1,000 | Sin ellas no se pueden medir las falsas alarmas |
| **Total** | | **≈ 1,650 – 2,050 machetes** | |

- **División:** 70/15/15 **por machete físico**, con *augmentation* solo en *train*. Además se reserva un **lote o máquina inyectora completa para *test*** (pendiente de confirmar), para medir si el modelo generaliza a otras máquinas. Se reparte la captura entre máquinas, lotes y turnos.
- **Esfuerzo (estimación por validar):** con ≈ 1.5 min por pieza, 1,650–2,050 piezas son ≈ 41–51 h de captura.
- **Piezas defectuosas disponibles:** si la tasa de defecto fuese `p` (pendiente de confirmar), habría que revisar `1,050 / p` piezas; por eso se propone recolectar el *scrap* retenido y provocar defectos controlados en el set-up.
- **Más allá del piloto:** crecer con las piezas rechazadas en operación hacia las cifras de la guía de Ultralytics.

---

## 7. Arquitectura e integración PC08 / PC10 / PC12

**Edge-first:** cada estación tiene su cámara y su nodo edge; todas envían a la **misma API y base de datos central**, diferenciadas por `station_id` y por el modelo cargado. No se requiere nube pública.

| Componente | Función |
|---|---|
| Nodo edge por estación | Captura, inferencia local (FastAPI + modelo), sin depender de internet |
| PostgreSQL | Registro de inspecciones con `station_id` (mismo esquema para las 3 estaciones) |
| MinIO (compatible con S3) | Imágenes originales y evidencia de piezas defectuosas; base del *dataset* histórico |
| Interfaz web (React + Vite) | Autenticación, vista en vivo, tablero multi-estación, historial filtrable |

- **PC12 — Inyectado:** implementado (esta entrega). Cascada futura: detector → anomalías de superficie → segmentación para medición.
- **PC10 — Montaje:** el defecto «desface de cacha» se observa tras el montaje; se añade nodo edge, nueva captura y un modelo propio. pendiente de confirmar
- **PC08 — Enderezado:** mismo patrón con su propio conjunto de defectos. pendiente de confirmar
- **Interfaz web:** prototipo de login y dashboard (React + Vite) con las estaciones PC08/PC10/PC12 y un historial filtrable. Conectada a `/predict` para subir fotos, ver veredicto, confianza, detecciones, cajas y mantener el historial en sesión.

---

## 8. Estructura del repositorio y calidad

```
PBL_Imacasa/
├── .github/workflows/ci.yml       # CI
├── api-imacasa-pc12/              # API, modelo, Dockerfile, pruebas
│   ├── main.py  model.py  Dockerfile
│   ├── requirements*.txt  pytest.ini
│   ├── test/                      # pruebas de contrato y de postproceso
│   └── weights/                   # best.pt + MODEL_CARD.json
├── script/                        # conversión HEIC→JPG y preparación del dataset
├── ui-imacasa-pc12/               # interfaz web (React + Vite)
└── data/                          # datos (fuera de git)
```

- Las imágenes **no se versionan en git** (`data/` ignorada); el plan es DVC (§3.2).
- Las credenciales por defecto son de la demo; la API las lee de `API_USER` y `API_PASSWORD`.
- Reportes: el reporte ejecutivo para IMACASA se entrega aparte (impreso o por correo).

## Referencias

- Bergmann, P., Fauser, M., Sattlegger, D., & Steger, C. (2019). MVTec AD — A comprehensive real-world dataset for unsupervised anomaly detection. *CVPR*.
- Roth, K., Pemula, L., Zepeda, J., Schölkopf, B., Brox, T., & Gehler, P. (2022). Towards total recall in industrial anomaly detection. *CVPR*, 14318–14328.
- Jocher, G., & Qiu, J. (2024). *Ultralytics YOLO11*. https://github.com/ultralytics/ultralytics
- Ultralytics. *Tips for best training results*. https://docs.ultralytics.com/yolov5/tutorials/tips_for_best_training_results
- Xie, E., et al. (2021). SegFormer: Simple and efficient design for semantic segmentation with transformers. *NeurIPS*, 34, 12077–12090.