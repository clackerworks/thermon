"""Local graphics API. Run with Python, then open http://127.0.0.1:8766."""

import argparse
import json
import math
import re
import secrets
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


def validate_scene(scene):
    if not isinstance(scene, dict):
        raise ValueError("Expected a scene object.")
    for key in ("width", "height"):
        value = scene.get(key)
        if type(value) is not int or not 1 <= value <= 4096:
            raise ValueError(f"{key} must be an integer from 1 to 4096.")
    if not isinstance(scene.get("title", ""), str) or len(scene.get("title", "")) > 200:
        raise ValueError("title must be text of at most 200 characters.")
    commands = scene.get("commands")
    if not isinstance(commands, list) or len(commands) > 2000:
        raise ValueError("commands must be an array of at most 2000 drawing commands.")

    def color(value):
        if not isinstance(value, str) or not re.fullmatch(r"#[0-9a-fA-F]{6}|none", value):
            raise ValueError("Colors must be #RRGGBB or none.")

    def number(value):
        if type(value) not in (int, float) or not math.isfinite(value) or abs(value) > 1e6:
            raise ValueError("Coordinates must be finite numbers between -1000000 and 1000000.")

    color(scene.get("background", "#10171d"))
    total_points = 0
    fields = {"line": ("x1", "y1", "x2", "y2"), "rect": ("x", "y", "width", "height"),
              "circle": ("cx", "cy", "r"), "text": ("x", "y"), "polyline": ()}
    for command in commands:
        if (not isinstance(command, dict) or not isinstance(command.get("type"), str)
                or command["type"] not in fields):
            raise ValueError("Command type must be line, rect, circle, text, or polyline.")
        kind = command["type"]
        for key in fields[kind]:
            number(command.get(key))
            if key in ("width", "height", "r") and command[key] < 0:
                raise ValueError("Shape sizes cannot be negative.")
        for key in ("stroke", "fill"):
            if key in command:
                color(command[key])
        stroke_width = command.get("strokeWidth", 2)
        number(stroke_width)
        if not 0 <= stroke_width <= 100:
            raise ValueError("strokeWidth must be between 0 and 100.")
        if kind == "text":
            if not isinstance(command.get("text"), str) or len(command["text"]) > 5000:
                raise ValueError("Text commands need text of at most 5000 characters.")
            if command.get("anchor", "start") not in ("start", "middle", "end"):
                raise ValueError("Text anchor must be start, middle, or end.")
            size = command.get("fontSize", 18)
            number(size)
            if not 1 <= size <= 200:
                raise ValueError("fontSize must be between 1 and 200.")
        if kind == "polyline":
            points = command.get("points")
            if not isinstance(points, list) or len(points) < 2:
                raise ValueError("Polylines need at least two [x, y] points.")
            total_points += len(points)
            if total_points > 20000:
                raise ValueError("A scene supports at most 20000 polyline points.")
            for point in points:
                if not isinstance(point, list) or len(point) != 2:
                    raise ValueError("Each point must be [x, y].")
                for value in point:
                    number(value)
    return scene


class GraphicsServer(ThreadingHTTPServer):
    def __init__(self, address):
        super().__init__(address, Handler)
        self.lock = threading.Lock()
        self.token = secrets.token_urlsafe(32)
        self.revision = 0
        self.scene = {"width": 1000, "height": 600, "title": "Graphics canvas",
                      "commands": [{"type": "text", "x": 40, "y": 70,
                                    "text": "Ready for drawing commands", "fill": "#a2e8ca"}]}


class Handler(BaseHTTPRequestHandler):
    def respond(self, status, value, mime="application/json"):
        body = value if isinstance(value, bytes) else json.dumps(value, allow_nan=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.end_headers()
        self.wfile.write(body)

    def local(self):
        return self.headers.get("Host") in {
            f"{host}:{self.server.server_port}" for host in ("127.0.0.1", "localhost")}

    def do_GET(self):
        if not self.local():
            return self.respond(403, {"error": "Local requests only."})
        if self.path == "/":
            return self.respond(200, Path(__file__).with_name("graphics_web.html").read_bytes(),
                                "text/html; charset=utf-8")
        if self.path == "/api/status":
            return self.respond(200, {"token": self.server.token})
        if self.path == "/api/scene":
            with self.server.lock:
                result = {"revision": self.server.revision, "scene": self.server.scene}
            return self.respond(200, result)
        self.respond(404, {"error": "Not found."})

    def do_POST(self):
        if not self.local() or self.headers.get("X-Graphics-Token") != self.server.token:
            return self.respond(403, {"error": "A valid X-Graphics-Token is required."})
        if self.path != "/api/scene":
            return self.respond(404, {"error": "Not found."})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 2_000_000:
                raise ValueError("Scene JSON must be between 1 byte and 2 MB.")
            scene = validate_scene(json.loads(self.rfile.read(length)))
        except (ValueError, RecursionError, OverflowError) as error:
            return self.respond(400, {"error": str(error)})
        with self.server.lock:
            self.server.scene = scene
            self.server.revision += 1
            revision = self.server.revision
        self.respond(200, {"revision": revision})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8766)
    args = parser.parse_args()
    with GraphicsServer(("127.0.0.1", args.port)) as server:
        print(f"Graphics: http://127.0.0.1:{server.server_port} (Ctrl+C to stop)", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
