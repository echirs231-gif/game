"""Собирает espanol/js/native-data.js из подобранных записей носителей.

Вход: JSON от select_examples.py (Tatoeba) и, если есть, JSON с записями Lingua Libre.
В приложение попадают только записи, чей mp3 действительно лежит в espanol/audio.

Запуск: python3 -I tools/build_native.py native.json [lingualibre.json]
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AUDIO = os.path.join(ROOT, 'espanol', 'audio')
OUT = os.path.join(ROOT, 'espanol', 'js', 'native-data.js')


def have(name):
    path = os.path.join(AUDIO, name)
    return os.path.isfile(path) and os.path.getsize(path) > 1000


tatoeba = json.load(open(sys.argv[1], encoding='utf-8'))
ll = json.load(open(sys.argv[2], encoding='utf-8')) if len(sys.argv) > 2 else {}

data = {}
for item_id, v in tatoeba.items():
    entry = {}
    e = v.get('exact')
    if e and have(f"{e['audio']}.mp3"):
        entry['n'] = {'f': f"{e['audio']}.mp3", 'u': e['user'], 'l': e['license'], 's': 'tatoeba', 'id': e['sid']}
    x = v.get('example')
    if x and have(f"{x['audio']}.mp3"):
        entry['x'] = {'f': f"{x['audio']}.mp3", 'u': x['user'], 'l': x['license'], 's': 'tatoeba', 'id': x['sid'],
                      'es': x['es'], 'ru': x['ru']}
    if entry:
        data[item_id] = entry

for item_id, w in ll.items():
    if have(w['f']) and 'n' not in data.get(item_id, {}):
        data.setdefault(item_id, {})['n'] = {'f': w['f'], 'u': w['user'], 'l': 'CC BY-SA 4.0', 's': 'lingualibre', 'id': w['title']}

with open(OUT, 'w', encoding='utf-8') as f:
    f.write('// Записи носителей языка (сгенерировано tools/build_native.py, не править вручную).\n')
    f.write('// n — запись самой фразы, x — пример-предложение с этим словом.\n')
    f.write('export const NATIVE = ')
    json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    f.write(';\n')

n = sum('n' in v for v in data.values())
x = sum('x' in v for v in data.values())
print(f'native-data.js: {len(data)} items, {n} native recordings, {x} examples')
