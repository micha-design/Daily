"""Uso: python3 publicar.py datos/AAAA-MM-DD.json
Revisa la edición, la compara con las anteriores y la copia a datos/ultima.json."""
import json, pathlib, re, shutil, sys

TIPOS = {"branding", "disenador", "tipografia", "paleta", "herramienta", "lectura", "red"}
nueva = pathlib.Path(sys.argv[1])
ed = json.loads(nueva.read_text())
err = []
if ed.get("fecha") != nueva.stem or not re.fullmatch(r"\d{4}-\d\d-\d\d", nueva.stem):
    err.append("la fecha no coincide con el nombre del archivo")

ids, urls, titulos = {}, {}, {}
for f in sorted(nueva.parent.glob("20*.json")):
    if f.stem < nueva.stem:
        for i in json.loads(f.read_text())["items"]:
            ids[i["id"]] = f.stem
            titulos[(i["tipo"], i["titulo"].lower())] = f.stem
            if i.get("url"):
                urls[i["url"]] = f.stem

vistos = set()
for i in ed.get("items", []):
    n = i.get("id", "?")
    if not re.fullmatch(r"[a-z0-9-]+", n): err.append(f"{n}: id inválido")
    if n in vistos: err.append(f"{n}: id repetido hoy")
    vistos.add(n)
    if i.get("tipo") not in TIPOS: err.append(f"{n}: tipo inválido")
    if not i.get("titulo") or not i.get("bajada"): err.append(f"{n}: falta título o bajada")
    if n in ids: err.append(f"{n}: ya salió el {ids[n]}")
    if i.get("url") in urls: err.append(f"{n}: esa url ya salió el {urls[i['url']]}")
    if (i.get("tipo"), i.get("titulo", "").lower()) in titulos: err.append(f"{n}: ese título ya salió")
    if i.get("tipo") != "paleta" and not str(i.get("url", "")).startswith("https://"): err.append(f"{n}: falta url https")
    if i.get("foto") and not i["foto"].startswith("https://"): err.append(f"{n}: la foto no es https")
    if i.get("tipo") == "paleta" and not all(re.fullmatch(r"#[0-9A-Fa-f]{6}", c) for c in i.get("colores") or ["x"]): err.append(f"{n}: colores inválidos")
    if i.get("tipo") == "branding" and not i.get("foto"): print(f"aviso: {n} no tiene foto")
for i in ed.get("items", []):
    if i.get("foto") and i.get("ajuste") != "contain":
        print(f'revisar: {i["id"]}: la app recorta la foto en vertical. Si es un logo o texto sobre fondo liso, poné "ajuste":"contain" y "fondo":"#RRGGBB" con el color de ese fondo.')
if not ed.get("items"): err.append("la edición está vacía")
if err:
    sys.exit("NO SE PUBLICA:\n- " + "\n- ".join(err))
shutil.copy(nueva, nueva.parent / "ultima.json")
print(f"OK: {len(ed['items'])} ítems")
