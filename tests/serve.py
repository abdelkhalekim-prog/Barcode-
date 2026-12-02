#!/usr/bin/env python3
# Static server for tests, with the cache headers Cloudflare Pages uses (always revalidate).
# Optional network throttle for every request (page, worker, service worker alike):
#   serve.py PORT DIR [bytes_per_second] [latency_ms]
import sys, functools, http.server, time, threading
port, d = int(sys.argv[1]), sys.argv[2]
RATE = float(sys.argv[3]) if len(sys.argv) > 3 else 0
LAT = float(sys.argv[4]) / 1000 if len(sys.argv) > 4 else 0
LOCK = threading.Lock(); BUCKET = [time.time()]  # one shared link, like a phone's connection
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'public, max-age=0, must-revalidate'); super().end_headers()
    def log_message(self, *a): pass
    def copyfile(self, src, dst):
        if LAT: time.sleep(LAT)
        if not RATE: return super().copyfile(src, dst)
        while True:
            buf = src.read(16384)
            if not buf: break
            with LOCK:  # share the bandwidth between parallel downloads
                now = time.time(); BUCKET[0] = max(BUCKET[0], now) + len(buf) / RATE; wait = BUCKET[0] - now
            if wait > 0: time.sleep(wait)
            dst.write(buf)
http.server.ThreadingHTTPServer(('', port), functools.partial(H, directory=d)).serve_forever()
