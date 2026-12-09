#!/usr/bin/env python3
"""Produce static snapshots of a Garden release from an exact Git commit.

Run from the Garden repository: python3 build-garden-archive.py VERSION COMMIT
Review and test the generated pages before adding them. Never overwrite a published archive.
"""
import argparse
import base64
import json
import re
import subprocess
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('version')
parser.add_argument('commit')
parser.add_argument('--markov-only', action='store_true',
    help='build only the Garden page for a Markov presentation correction')
args = parser.parse_args()
version = args.version
if not re.fullmatch(r'(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)', version):
    parser.error('expected a numeric major.minor.patch version')
commit = subprocess.check_output(['git', 'rev-parse', '--verify', '--end-of-options', args.commit + '^{commit}'], text=True).strip()
main, orbit = f'garden-v{version}.html', f'orbit-lab-v{version}.html'
if Path(main).exists() or (not args.markov_only and Path(orbit).exists()):
    parser.error('an output already exists; published snapshots must never be overwritten')

def read(path):
    return subprocess.check_output(['git', 'show', f'{commit}:{path}'])

def source(path):
    return read(path).decode('utf-8')

def data(mime, payload):
    return f'data:{mime};base64,' + base64.b64encode(payload).decode('ascii')

def css(path):
    return re.sub(r'url\((fonts/[^)]+)\)', lambda m: 'url(' + data('font/woff2',read(m[1])) + ')', source(path))

def js(path):
    text = source(path)
    if path == 'garden-run.js' and args.markov_only:
        if not re.search(r"markov:\s*\['[^']+',\s*'" + re.escape(version) + r"'\s*,\s*'#markov'\]", text):
            raise SystemExit('The Markov tool version must match the snapshot version.')
        if not re.search(r"'" + re.escape(version) + r"':\s*Object\.freeze\(\['markov'\]\)", text):
            raise SystemExit('Register the version for Markov only before building.')
        # Keep the catalog routes intact. Only Markov cites or shares this archive.
    if path in ('garden-run.js', f'garden-v{version}-run.js') and not args.markov_only:
        versions = set(re.findall(r",\s*'([0-9]+\.[0-9]+\.[0-9]+)'\s*,\s*'(?:#|orbit-lab)", text))
        if versions != {version}:
            raise SystemExit('The archive version must match all tool versions in the snapshot catalog.')
        target = "id==='space' ? " + json.dumps(orbit) + " : " + json.dumps(main) + " + route"
        text, n = re.subn(r"const \[title,toolVersion,route\][^;]+;",
            "const [title,toolVersion,route] = CATALOG[id], citationUrl = new URL(" + target + ",GARDEN).href;", text, count=1)
        if n != 1:
            raise SystemExit('Review citation integration for this snapshot.')
        start = text.index('  function navigateRun(')
        end = text.index('\n  }', start)+4
        text = text[:start] + """  function navigateRun(id,token) {
    return new URL((standalone() ? %s+'#' : %s+'#'+id+'?')+'run='+token,GARDEN).href;
  }""" % (json.dumps(orbit), json.dumps(main)) + text[end:]
    if path == 'js/particles-init.js':
        text, n = re.subn(r"const response = await fetch\('js/particles.json'\);.*?config = await response.json\(\);", lambda _: 'config = ' + json.dumps(json.loads(source('js/particles.json'))) + ';', text, flags=re.S)
        if n != 1:
            raise SystemExit('Review particle configuration integration for this snapshot.')
    if path in ('circuit-studio.js', f'garden-v{version}-circuit-studio.js'):
        text, n = re.subn(r"storeKey='bgecko-circuit-studio-[^']+'", f"storeKey='bgecko-circuit-studio-archive-{version}'", text, count=1)
        if n != 1:
            raise SystemExit('Review archive storage isolation for Circuit Studio.')
    return text.encode('utf-8')

def page(path):
    text = source(path)
    text = re.sub(r'<link rel="stylesheet" href="([^"?]+)(?:\?[^"]+)?"\s*>',
        lambda m: '' if m[1]=='garden-likes.css' else '<style>\n'+css(m[1])+'\n</style>', text)
    text = re.sub(r'<script (?:defer )?src="([^"?]+)(?:\?[^"]+)?"(?: defer)?></script>',
        lambda m: '' if m[1]=='garden-likes.js' else '<script defer src="'+data('application/javascript',js(m[1]))+'"></script>', text)
    text = re.sub(r'(?<=")img/([^"]+\.png)(?=")', lambda m: data('image/png',read('img/'+m[1])), text)
    if not args.markov_only:
        text = text.replace('href="orbit-lab.html"',f'href="{orbit}"').replace('href="./#utilities"',f'href="{main}#utilities"')
    banner = f'<aside aria-label="Archive notice" style="position:relative;z-index:4;padding:.65rem 1rem;background:#162433;color:#fff;text-align:center;font:15px/1.45 system-ui">Archived Garden v{version}. <a style="color:#9ed9ff" href="https://bgeckoresearch.github.io/">Current Garden</a> · <a style="color:#9ed9ff" href="changelog.html">Changelog</a></aside>'
    text = re.sub(r'(<body\b[^>]*>)',lambda m:m[1]+'\n'+banner,text,count=1)
    text = text.replace('</head>',f'<meta name="robots" content="noindex">\n<!-- Archived source: {commit} -->\n</head>',1)
    return text

outputs = [(main, page('index.html'))]
if not args.markov_only:
    outputs.append((orbit, page('orbit-lab.html')))
for name, content in outputs:
    with Path(name).open('x',encoding='utf-8') as f:
        f.write(content)
