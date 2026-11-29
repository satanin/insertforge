"""Snapshot the standard-nozzle process variants from an official Bambu profile directory.

Usage: python scripts/snapshot-bambu-processes.py /path/to/BBL/process
Machine, filament and personal user profiles are deliberately not imported.
"""
import json
import sys
from pathlib import Path

root = Path(sys.argv[1])
profiles = {p.stem: json.loads(p.read_text()) for p in root.glob('*.json')}
metadata = {'type', 'name', 'inherits', 'from', 'setting_id', 'instantiation', 'description', 'compatible_printers'}

def resolve(name):
    item = profiles[name]
    parent = resolve(item['inherits']) if item.get('inherits') in profiles else {}
    return {**parent, **item}

result = {'source': {
    'repository': 'https://github.com/bambulab/BambuStudio',
    'path': 'resources/profiles/BBL/process',
    'studioVersion': '02.06.01.55',
    'variant': 'Direct Drive Standard · 0.4 mm',
}, 'profiles': {}}
for key, name in [('standard', '0.20mm Standard @BBL X1C'), ('draft', '0.28mm Extra Draft @BBL X1C')]:
    data = resolve(name)
    # Official process vectors have standard/high-flow entries. Export one standard
    # nozzle, matching the existing single-extruder plate archive schema.
    values = {k: v[:1] if isinstance(v, list) and len(v) == 2 else v for k, v in data.items() if k not in metadata}
    result['profiles'][key] = {'name': name, 'settings': dict(sorted(values.items()))}
output = Path(__file__).resolve().parents[1] / 'src/lib/data/bambu3mfProcesses.json'
output.write_text(json.dumps(result, indent=2, ensure_ascii=False) + '\n')
