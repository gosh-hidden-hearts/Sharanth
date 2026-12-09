# Actual MEGA Cloud Integration Guide (`megajs`)

## Why `megajs`?
- MEGA does not distribute an official pure-Node.js npm package (official SDKs are C++ and `MEGAcmd` CLI).
- Python's legacy `mega.py` library is unmaintained and incompatible with Python 3.11+ (`3.14` locally) and modern crypto dependencies.
- `megajs` (`1.x`) is actively used in Node.js, supports ESM, encrypted `Storage` login, 2FA (`secondFactorCode`), session dump/restore (`toJSON()` / `fromJSON()`), folder creation (`mkdir`), streaming `upload()`, streaming `download()`, `rename()`, `moveTo()`, and `delete()`.

## Security & Limitation Handling
1. **Credentials Never Leave Backend:** `MEGA_EMAIL` and `MEGA_PASSWORD` are read exclusively by `backend/src/services/mega/megaService.js`.
2. **No Permanent Public Links:** The backend never generates or exposes `mega.nz` shared links (`file.link()`). Instead, previews and media downloads use authenticated Express endpoints and short-lived HMAC-signed stream tokens.
3. **Thumbnails & Previews:** `megajs` does not auto-generate image thumbnails. When uploading photos, the backend uses `sharp` to generate lightweight 120x120 thumbnails and max-1000px previews for MEGA attributes and fast UI loading.

## Expected MEGA Folder Structure
The backend folder mapper supports automatic creation and browsing of:
```text
MEGA/
  PERSONAL/
    USER_1/
    USER_2/
  SHARED/
    MEMORIES/
    PHOTOS/
    VIDEOS/
    SPECIAL_DAYS/
    CHAT/
```
All folder names can be overridden in `backend/.env` or `couple_settings.mega_folder_map`.
