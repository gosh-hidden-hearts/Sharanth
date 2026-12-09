# Python Supporting Utilities

Optional supporting microservices and offline utilities for **US — Our Private Universe**:

- Safe filename normalization & path sanitization
- Optional image EXIF/dimension inspection (`Pillow`)
- Maintenance helpers without touching unmaintained third-party MEGA Python libraries (all real MEGA integration lives in `backend/src/services/mega/`)

## Setup

```bash
cd python-services
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

## Run Tests

```bash
python -m unittest discover -s utilities -p "test_*.py"
```
