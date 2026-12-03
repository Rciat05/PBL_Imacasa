import os

# Las pruebas de contrato NO necesitan el modelo real ni PyTorch: usan el stub.
os.environ["MODEL_BACKEND"] = "stub"
