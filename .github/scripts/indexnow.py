"""Notify IndexNow of public, deployed sitemap-page changes on main."""
import json
import os
import re
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

HOST = 'www.writemythesis.in'
ORIGIN = 'https://' + HOST
KEY_FILE = 'b86b90449db147e18b577a8e2e8ee96a.txt'
ENDPOINT = 'https://api.indexnow.org/indexnow'
# The ownership-key commit predates the first manual submissions. Bootstrap
# from there once; subsequent successful workflow runs become the baseline.
INITIAL_BASE = 'a3d0b5dfed5d1df494456347003637f952831c7e'


def git(*args, missing=False):
    result = subprocess.run(['git', *args], stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE, check=False)
    if result.returncode:
        if missing:
            return None
        raise RuntimeError('Git command failed: ' + ' '.join(args[:2]))
    return result.stdout


def sitemap(content):
    root = ET.fromstring(content)
    urls = set()
    for loc in root.findall('{*}url/{*}loc'):
        url = (loc.text or '').strip()
        parts = urllib.parse.urlsplit(url)
        if (parts.scheme != 'https' or parts.netloc != HOST or parts.query or
                parts.fragment or not re.fullmatch(r'/[a-zA-Z0-9/_-]*', parts.path)
                or '//' in parts.path):
            raise ValueError('Invalid public sitemap URL: ' + url)
        urls.add(url)
    if not urls:
        raise ValueError('Empty sitemap; refusing to submit.')
    return urls


def body_at(ref, url):
    path = urllib.parse.urlsplit(url).path.strip('/')
    candidates = ['index.html'] if not path else [path + '.html', path + '/index.html']
    for file in candidates:
        body = git('show', f'{ref}:{file}', missing=True)
        if body is not None:
            return body
    return None


def changes(base, head, old_urls, new_urls):
    result = {}
    for url in sorted(old_urls | new_urls):
        before = body_at(base, url) if url in old_urls else None
        after = body_at(head, url)
        if url in new_urls:
            if after is None:
                raise ValueError('Missing source HTML for sitemap URL: ' + url)
            if url not in old_urls or before != after:
                result[url] = after
        elif before is not None and before != after:
            # A URL removed only from the sitemap is not necessarily deleted.
            # Notify only if its source actually changed or disappeared.
            result[url] = after
    return result


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def get(url):
    req = urllib.request.Request(url, headers={
        'User-Agent': 'WriteMyThesis-IndexNow/1.0',
        'Cache-Control': 'no-cache', 'Accept-Encoding': 'identity'})
    opener = urllib.request.build_opener(NoRedirect())
    try:
        with opener.open(req, timeout=20) as response:
            return response.status, response.read(), response.headers.get('Location', '')
    except urllib.error.HTTPError as exc:
        return exc.code, b'', exc.headers.get('Location', '')


def previous_success():
    repository = os.environ['GITHUB_REPOSITORY']
    if repository != 'sisodiaabhilashas-debug/writemythesis':
        raise RuntimeError('Refusing to operate outside the intended repository.')
    url = ('https://api.github.com/repos/' + repository +
           '/actions/workflows/indexnow.yml/runs?branch=main&status=success&per_page=20')
    headers = {'Accept': 'application/vnd.github+json', 'User-Agent': 'WMT-IndexNow',
               'Authorization': 'Bearer ' + os.environ['GITHUB_TOKEN'],
               'X-GitHub-Api-Version': '2022-11-28'}
    with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=20) as response:
        runs = json.load(response)['workflow_runs']
    for run in runs:
        if str(run['id']) != os.environ['GITHUB_RUN_ID'] and run['conclusion'] == 'success':
            sha = run['head_sha']
            if not re.fullmatch(r'[0-9a-f]{40}', sha):
                raise ValueError('Invalid baseline commit SHA.')
            return sha
    return INITIAL_BASE


def live_matches(expected_urls, changed, key):
    status, content, _ = get(ORIGIN + '/sitemap.xml')
    if status != 200 or sitemap(content) != expected_urls:
        return False, 'production sitemap not yet current'
    status, content, _ = get(ORIGIN + '/' + KEY_FILE)
    if status != 200 or content.decode('utf-8').strip() != key:
        return False, 'production ownership key not verified'
    for url, expected in changed.items():
        status, body, destination = get(url)
        if expected is None:
            if status in (404, 410):
                continue
            if status in (301, 302, 307, 308) and destination:
                resolved = urllib.parse.urlsplit(urllib.parse.urljoin(url, destination))
                if resolved.scheme == 'https' and resolved.netloc == HOST and resolved.geturl() != url:
                    continue
            return False, 'removed URL still appears live: ' + url
        if status != 200 or body != expected:
            return False, 'production page not yet current: ' + url
    return True, 'verified production pages and key'


def submit(urls, key):
    for start in range(0, len(urls), 10000):
        payload = json.dumps({'host': HOST, 'key': key,
                              'keyLocation': ORIGIN + '/' + KEY_FILE,
                              'urlList': urls[start:start + 10000]}).encode('utf-8')
        req = urllib.request.Request(ENDPOINT, data=payload, method='POST', headers={
            'Content-Type': 'application/json; charset=utf-8',
            'User-Agent': 'WriteMyThesis-IndexNow/1.0'})
        try:
            with urllib.request.urlopen(req, timeout=30) as response:
                status = response.status
        except urllib.error.HTTPError as exc:
            raise RuntimeError(f'IndexNow rejected submission: HTTP {exc.code}; retry on a later run.') from None
        if status not in (200, 202):
            raise RuntimeError(f'Unexpected IndexNow status: HTTP {status}')
        print(f'IndexNow HTTP {status}: {len(urls[start:start + 10000])} URL(s) accepted for processing.', flush=True)
        if status == 202:
            print('Key validation is pending; acceptance is not a guarantee of indexing.', flush=True)


def main():
    head = git('rev-parse', 'HEAD').decode().strip()
    if os.environ.get('GITHUB_REF') != 'refs/heads/main':
        raise RuntimeError('Only production branch main can submit URLs.')
    base = previous_success()
    print(f'Comparing {base[:12]} with {head[:12]}', flush=True)
    old_urls = sitemap(git('show', f'{base}:sitemap.xml'))
    new_urls = sitemap(git('show', f'{head}:sitemap.xml'))
    changed = changes(base, head, old_urls, new_urls)
    # Optional manual test is limited to the canonical home page.
    if os.environ.get('TEST_HOMEPAGE') == 'true':
        home = ORIGIN + '/'
        if home not in new_urls:
            raise RuntimeError('Homepage missing from sitemap.')
        changed[home] = body_at(head, home)
        if changed[home] is None:
            raise RuntimeError('Homepage source missing.')
    if not changed:
        print('No changed indexable public pages; no IndexNow request sent.', flush=True)
        return
    key = git('show', f'{head}:{KEY_FILE}').decode().strip()
    if not re.fullmatch(r'[A-Za-z0-9-]{8,128}', key) or KEY_FILE != key + '.txt':
        raise RuntimeError('Invalid IndexNow key file.')
    print(f'{len(changed)} added, changed or removed URL(s); checking live production.', flush=True)
    deadline = time.monotonic() + 300
    while True:
        try:
            ready, note = live_matches(new_urls, changed, key)
        except (OSError, ValueError, ET.ParseError) as exc:
            ready, note = False, f'production verification unavailable ({type(exc).__name__})'
        if ready:
            print(note, flush=True)
            break
        if time.monotonic() >= deadline:
            raise RuntimeError('Production verification timed out: ' + note)
        print('Waiting: ' + note, flush=True)
        time.sleep(20)
    for url in changed:
        print(url, flush=True)
    submit(list(changed), key)


if __name__ == '__main__':
    main()
