#!/usr/bin/env python3
"""Graba las frases de lineas.json con ElevenLabs (solo las que falten).
Uso: python3 tools/voces/grabar.py RUTA_ARCHIVO_CLAVE
La clave se lee de un archivo FUERA del repositorio y nunca se guarda aquí."""
import json, os, sys, time, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
cfg = json.load(open(os.path.join(ROOT, 'tools/voces/lineas.json'), encoding='utf-8'))
key = open(sys.argv[1], encoding='utf-8-sig').read().strip()
lines = {sp: dict(v) for sp, v in cfg['lineas'].items()}
for sp in cfg['hablan_como_vecinos']:
    lines.setdefault(sp, {}).update(cfg['vecinos'])
out = os.path.join(ROOT, 'assets/voices')
manifest, files, chars = {}, [], 0
for sp, keys in lines.items():
    vid = cfg['voces'][sp]
    os.makedirs(os.path.join(out, sp), exist_ok=True)
    for k, texts in keys.items():
        manifest.setdefault(sp, {})[k] = len(texts)
        for i, t in enumerate(texts, 1):
            rel = f'assets/voices/{sp}/{k}-{i}.mp3'
            files.append(rel)
            p = os.path.join(ROOT, rel)
            if os.path.exists(p) and os.path.getsize(p) > 1000:
                continue
            body = json.dumps({'text': t, 'model_id': 'eleven_v3', 'voice_settings': {'stability': 0.5}}).encode()
            req = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{vid}?output_format=mp3_22050_32',
                                         data=body, headers={'xi-api-key': key, 'Content-Type': 'application/json'})
            for intento in range(3):
                try:
                    data = urllib.request.urlopen(req, timeout=90).read(); break
                except Exception as e:
                    print('reintento', rel, e); time.sleep(3)
            else:
                sys.exit('falló ' + rel)
            open(p, 'wb').write(data); chars += len(t)
            print('ok', rel)
js = ('// Generado por tools/voces/grabar.py: cuántas versiones hay de cada frase de cada personaje.\n'
      'export const LINES = ' + json.dumps(manifest, ensure_ascii=False, sort_keys=True) + ';\n'
      'export const FILES = ' + json.dumps(files) + ';\n')
open(os.path.join(ROOT, 'src/core/voicelines.js'), 'w', encoding='utf-8').write(js)
print('hecho:', len(files), 'archivos;', chars, 'letras grabadas ahora')
