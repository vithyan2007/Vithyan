"""NEON STRIKE — a standalone arcade space shooter for Python 3 / Tkinter.

Mac: python3 space_shooter_mac.py
Controls: WASD or arrow keys move, Space/J fires, P pauses,
          Enter starts/restarts, R restarts, Esc quits.
No third-party packages or image files are required.
"""

import math
import random
import time
import tkinter as tk
from pathlib import Path

WIDTH, HEIGHT = 700, 790
FPS_MS = 16
BG = "#070b1c"
CYAN = "#55eaff"
PURPLE = "#ac7aff"
PINK = "#ff5d9d"
GOLD = "#ffd76b"
GREEN = "#71ffa9"
WHITE = "#edfaff"
SAVE_FILE = Path.home() / ".neon_strike_best_score"


def overlapping(a, b, extra=0):
    return abs(a["x"] - b["x"]) < a["r"] + b["r"] + extra and abs(a["y"] - b["y"]) < a["r"] + b["r"] + extra


class SpaceShooter:
    def __init__(self, root):
        self.root = root
        self.root.title("NEON STRIKE | Space Shooter")
        self.root.configure(bg=BG)
        self.root.resizable(False, False)
        self.canvas = tk.Canvas(root, width=WIDTH, height=HEIGHT, bg=BG,
                                highlightthickness=0)
        self.canvas.pack()
        self.keys = set()
        self.best = self.load_best()
        self.stars = [dict(x=random.uniform(0, WIDTH), y=random.uniform(0, HEIGHT),
                           speed=random.uniform(25, 150), radius=random.choice((1, 1, 2)))
                      for _ in range(85)]
        self.state = "menu"
        self.reset_world()
        root.bind_all("<KeyPress>", self.keydown)
        root.bind_all("<KeyRelease>", self.keyup)
        root.protocol("WM_DELETE_WINDOW", root.destroy)
        self.last_time = time.perf_counter()
        self.loop()

    @staticmethod
    def load_best():
        try:
            return int(SAVE_FILE.read_text().strip())
        except (OSError, ValueError):
            return 0

    def save_best(self):
        self.best = max(self.score, self.best)
        try:
            SAVE_FILE.write_text(str(self.best))
        except OSError:
            pass

    def reset_world(self):
        self.player = {"x": WIDTH / 2, "y": HEIGHT - 105, "r": 17,
                       "hp": 5, "shield": 0, "invuln": 0, "rapid": 0}
        self.bullets = []
        self.enemies = []
        self.enemy_bullets = []
        self.pickups = []
        self.particles = []
        self.score = 0
        self.kills = 0
        self.wave = 1
        self.elapsed = 0
        self.spawn_timer = 0.7
        self.shoot_timer = 0
        self.boss_appeared = False
        self.banner_timer = 1.8

    def start(self):
        self.reset_world()
        self.keys.clear()
        self.state = "playing"

    def keydown(self, event):
        key = event.keysym.lower()
        if key in ("return", "kp_enter") and self.state in ("menu", "gameover"):
            self.start()
            return
        if key == "r" and self.state in ("playing", "paused", "gameover"):
            self.start()
            return
        if key == "p" and self.state in ("playing", "paused"):
            self.state = "paused" if self.state == "playing" else "playing"
            self.keys.clear()
            return
        if key == "escape":
            self.root.destroy()
            return
        self.keys.add(key)

    def keyup(self, event):
        self.keys.discard(event.keysym.lower())

    def burst(self, x, y, color, amount=12):
        for _ in range(amount):
            a = random.uniform(0, 2 * math.pi)
            speed = random.uniform(35, 180)
            self.particles.append({"x": x, "y": y,
                                   "vx": math.cos(a) * speed,
                                   "vy": math.sin(a) * speed,
                                   "life": random.uniform(0.2, 0.6),
                                   "color": color})

    def spawn_enemy(self):
        kind = random.choices(["scout", "zigzag", "tank"], weights=[7, 3, 1])[0]
        x = random.randint(45, WIDTH - 45)
        hp = 1 if kind == "scout" else (2 if kind == "zigzag" else 5)
        r = 17 if kind == "scout" else (20 if kind == "zigzag" else 29)
        self.enemies.append({"x": float(x), "base_x": float(x), "y": -36.0,
                             "r": r, "hp": hp, "max_hp": hp, "kind": kind,
                             "t": random.uniform(0, 6),
                             "speed": (100 if kind == "scout" else 85 if kind == "zigzag" else 55)
                                      + 12 * (self.wave - 1),
                             "shot": random.uniform(1.0, 3.1), "value": hp * 100})

    def spawn_boss(self):
        hp = 24 + 6 * (self.wave // 5)
        self.enemies.append({"x": WIDTH / 2, "base_x": WIDTH / 2,
                             "y": -90.0, "r": 58, "hp": hp, "max_hp": hp,
                             "kind": "boss", "t": 0.0, "speed": 70,
                             "shot": 1.5, "value": 3000})
        self.boss_appeared = True
        self.banner_timer = 2.3

    def fire(self):
        p = self.player
        if self.shoot_timer > 0:
            return
        self.shoot_timer = 0.11 if p["rapid"] > 0 else 0.22
        offsets = (-10, 10) if p["rapid"] > 0 else (0,)
        for offset in offsets:
            self.bullets.append({"x": p["x"] + offset, "y": p["y"] - 26,
                                 "r": 5, "vy": -560, "damage": 1})

    def enemy_shoot(self, e):
        if e["kind"] == "boss":
            for angle in (-0.45, -0.22, 0, 0.22, 0.45):
                self.enemy_bullets.append({"x": e["x"], "y": e["y"] + 48,
                                           "r": 6, "vx": math.sin(angle) * 185,
                                           "vy": math.cos(angle) * 210})
        else:
            dx = self.player["x"] - e["x"]
            dy = max(30, self.player["y"] - e["y"])
            magnitude = max(1, math.hypot(dx, dy))
            speed = 220 if e["kind"] == "tank" else 175
            self.enemy_bullets.append({"x": e["x"], "y": e["y"] + e["r"],
                                       "r": 5, "vx": speed * dx / magnitude,
                                       "vy": speed * dy / magnitude})

    def hit_player(self):
        p = self.player
        if p["invuln"] > 0:
            return
        if p["shield"] > 0:
            p["shield"] = 0
            p["invuln"] = 0.6
            self.burst(p["x"], p["y"], CYAN, 18)
            return
        p["hp"] -= 1
        p["invuln"] = 1.2
        self.burst(p["x"], p["y"], PINK, 22)
        if p["hp"] <= 0:
            self.state = "gameover"
            self.save_best()

    def defeat(self, e):
        if e not in self.enemies:
            return
        self.enemies.remove(e)
        self.score += e["value"]
        self.kills += 1
        self.burst(e["x"], e["y"], GOLD if e["kind"] == "boss" else PINK,
                   45 if e["kind"] == "boss" else 14)
        if random.random() < (0.95 if e["kind"] == "boss" else 0.10):
            kind = random.choice(["heal", "shield", "rapid"])
            self.pickups.append({"x": e["x"], "y": e["y"], "r": 14, "kind": kind})

    def update(self, dt):
        self.elapsed += dt
        p = self.player
        p["invuln"] = max(0, p["invuln"] - dt)
        p["rapid"] = max(0, p["rapid"] - dt)
        self.shoot_timer = max(0, self.shoot_timer - dt)
        self.banner_timer = max(0, self.banner_timer - dt)

        dx = ("d" in self.keys or "right" in self.keys) - ("a" in self.keys or "left" in self.keys)
        dy = ("s" in self.keys or "down" in self.keys) - ("w" in self.keys or "up" in self.keys)
        length = max(1, math.hypot(dx, dy))
        p["x"] = min(WIDTH - 26, max(26, p["x"] + dx / length * 340 * dt))
        p["y"] = min(HEIGHT - 32, max(110, p["y"] + dy / length * 340 * dt))
        if "space" in self.keys or "j" in self.keys:
            self.fire()

        # Increase difficulty every 12 kills.
        new_wave = 1 + self.kills // 12
        if new_wave > self.wave:
            self.wave = new_wave
            self.banner_timer = 2.0
            self.boss_appeared = False

        self.spawn_timer -= dt
        boss_alive = any(e["kind"] == "boss" for e in self.enemies)
        if self.wave % 5 == 0 and not self.boss_appeared:
            self.spawn_boss()
        elif self.spawn_timer <= 0 and not boss_alive:
            self.spawn_enemy()
            self.spawn_timer = max(0.26, 1.05 - self.wave * 0.065) * random.uniform(0.75, 1.4)

        for b in self.bullets[:]:
            b["y"] += b["vy"] * dt
            if b["y"] < -20:
                self.bullets.remove(b)
                continue
            for e in self.enemies[:]:
                if overlapping(b, e):
                    if b in self.bullets:
                        self.bullets.remove(b)
                    e["hp"] -= b["damage"]
                    self.burst(b["x"], b["y"], CYAN, 4)
                    if e["hp"] <= 0:
                        self.defeat(e)
                    break

        for e in self.enemies[:]:
            e["t"] += dt
            if e["kind"] == "boss":
                e["y"] = min(105, e["y"] + e["speed"] * dt)
                e["x"] = WIDTH / 2 + math.sin(e["t"] * 1.1) * 190
            else:
                e["y"] += e["speed"] * dt
                if e["kind"] == "zigzag":
                    e["x"] = min(WIDTH - 28, max(28, e["base_x"] + math.sin(e["t"] * 3.7) * 85))
            e["shot"] -= dt
            if e["shot"] <= 0 and e["y"] > 20:
                self.enemy_shoot(e)
                e["shot"] = random.uniform(1.1, 2.5) if e["kind"] != "boss" else 0.95
            if e["y"] > HEIGHT + 70:
                self.enemies.remove(e)
            elif overlapping(e, p, -5):
                self.hit_player()
                if e["kind"] != "boss":
                    self.defeat(e)
                else:
                    p["y"] = min(HEIGHT - 32, p["y"] + 25)

        for b in self.enemy_bullets[:]:
            b["x"] += b["vx"] * dt
            b["y"] += b["vy"] * dt
            if b["y"] > HEIGHT + 20 or b["x"] < -20 or b["x"] > WIDTH + 20:
                self.enemy_bullets.remove(b)
            elif overlapping(b, p, -6):
                self.enemy_bullets.remove(b)
                self.hit_player()

        for pickup in self.pickups[:]:
            pickup["y"] += 105 * dt
            if overlapping(pickup, p):
                if pickup["kind"] == "heal":
                    p["hp"] = min(5, p["hp"] + 1)
                elif pickup["kind"] == "shield":
                    p["shield"] = 1
                else:
                    p["rapid"] = 8.0
                self.burst(pickup["x"], pickup["y"], GREEN, 12)
                self.pickups.remove(pickup)
            elif pickup["y"] > HEIGHT + 20:
                self.pickups.remove(pickup)

        for particle in self.particles[:]:
            particle["x"] += particle["vx"] * dt
            particle["y"] += particle["vy"] * dt
            particle["life"] -= dt
            if particle["life"] <= 0:
                self.particles.remove(particle)

        if self.score > self.best:
            self.best = self.score

    def ship(self, x, y, color, size=1.0, player=False):
        c = self.canvas
        r = 18 * size
        if player:
            # Cyan jet flame and triangular ship.
            flame = random.uniform(9, 19) * size
            c.create_polygon(x - r / 3, y + r / 2, x, y + r + flame,
                             x + r / 3, y + r / 2, fill=GOLD, outline="")
            c.create_polygon(x, y - r * 1.5, x - r * 1.25, y + r * 0.9,
                             x, y + r * 0.35, x + r * 1.25, y + r * 0.9,
                             fill="#183855", outline=color, width=3)
            c.create_polygon(x, y - r * 0.9, x - 5 * size, y + r * 0.3,
                             x + 5 * size, y + r * 0.3, fill=color)
        else:
            c.create_polygon(x, y + r * 1.15, x - r * 1.25, y - r * 0.6,
                             x - r * 0.35, y - r * 0.4, x, y,
                             x + r * 0.35, y - r * 0.4, x + r * 1.25, y - r * 0.6,
                             fill="#36152f", outline=color, width=2)
            c.create_oval(x - 4 * size, y - 5 * size, x + 4 * size, y + 4 * size,
                          fill=color, outline="")

    def draw_background(self, dt):
        c = self.canvas
        c.create_rectangle(0, 0, WIDTH, HEIGHT, fill=BG, outline="")
        # Atmospheric vertical sector lines.
        for x in range(0, WIDTH, 70):
            c.create_line(x, 0, x, HEIGHT, fill="#111b32")
        for y in range(0, HEIGHT, 70):
            c.create_line(0, y, WIDTH, y, fill="#101830")
        for star in self.stars:
            if self.state == "playing":
                star["y"] += star["speed"] * dt
                if star["y"] > HEIGHT:
                    star["y"] = 0
                    star["x"] = random.uniform(0, WIDTH)
            r = star["radius"]
            color = "#3d6e88" if r == 1 else "#86dce9"
            c.create_line(star["x"], star["y"], star["x"],
                          star["y"] + max(2, star["speed"] / 25),
                          fill=color, width=r)

    def draw_ui(self):
        c = self.canvas
        c.create_rectangle(0, 0, WIDTH, 82, fill="#0a1129", outline="")
        c.create_line(0, 82, WIDTH, 82, fill="#263b59")
        c.create_text(24, 19, text="NEON STRIKE", anchor="w",
                      fill=CYAN, font=("Menlo", 18, "bold"))
        c.create_text(24, 49, text="HEALTH", anchor="w", fill="#9eb6c8",
                      font=("Menlo", 11, "bold"))
        for i in range(5):
            c.create_rectangle(94 + i * 24, 43, 112 + i * 24, 58,
                               fill=PINK if i < self.player["hp"] else "#223048",
                               outline="")
        c.create_text(WIDTH / 2, 23, text="SCORE  {:06d}".format(self.score),
                      fill=WHITE, font=("Menlo", 17, "bold"))
        c.create_text(WIDTH / 2, 52, text="WAVE  {}".format(self.wave),
                      fill=GOLD, font=("Menlo", 12, "bold"))
        c.create_text(WIDTH - 22, 24, text="BEST  {:06d}".format(self.best),
                      anchor="e", fill=GREEN, font=("Menlo", 12, "bold"))
        status = []
        if self.player["shield"]:
            status.append("SHIELD")
        if self.player["rapid"] > 0:
            status.append("RAPID {:.0f}s".format(self.player["rapid"]))
        c.create_text(WIDTH - 22, 54, text="  ".join(status), anchor="e",
                      fill=CYAN, font=("Menlo", 10, "bold"))

    def draw_world(self):
        c = self.canvas
        for bullet in self.bullets:
            x, y = bullet["x"], bullet["y"]
            c.create_line(x, y + 12, x, y - 12, fill=CYAN, width=4)
            c.create_line(x, y + 7, x, y - 10, fill=WHITE, width=1)
        for bullet in self.enemy_bullets:
            x, y, r = bullet["x"], bullet["y"], bullet["r"]
            c.create_oval(x - r, y - r, x + r, y + r, fill=PINK, outline=GOLD)
        for e in self.enemies:
            color = GOLD if e["kind"] == "boss" else (PURPLE if e["kind"] == "tank" else PINK)
            self.ship(e["x"], e["y"], color, 2.6 if e["kind"] == "boss" else
                      1.5 if e["kind"] == "tank" else 1.0)
            if e["hp"] < e["max_hp"]:
                r = e["r"]
                c.create_rectangle(e["x"] - r, e["y"] - r - 18,
                                   e["x"] + r, e["y"] - r - 13,
                                   fill="#35445c", outline="")
                c.create_rectangle(e["x"] - r, e["y"] - r - 18,
                                   e["x"] - r + 2 * r * e["hp"] / e["max_hp"],
                                   e["y"] - r - 13, fill=GOLD, outline="")
        for pickup in self.pickups:
            x, y = pickup["x"], pickup["y"]
            label = {"heal": "+", "shield": "S", "rapid": "R"}[pickup["kind"]]
            color = {"heal": GREEN, "shield": CYAN, "rapid": GOLD}[pickup["kind"]]
            c.create_oval(x - 14, y - 14, x + 14, y + 14,
                          outline=color, fill="#18303a", width=2)
            c.create_text(x, y, text=label, fill=color, font=("Menlo", 14, "bold"))
        p = self.player
        if p["invuln"] <= 0 or int(self.elapsed * 14) % 2 == 0:
            self.ship(p["x"], p["y"], CYAN, player=True)
        if p["shield"]:
            c.create_oval(p["x"] - 30, p["y"] - 35, p["x"] + 30, p["y"] + 30,
                          outline=CYAN, width=3)
        for particle in self.particles:
            x, y = particle["x"], particle["y"]
            c.create_oval(x - 2, y - 2, x + 2, y + 2,
                          fill=particle["color"], outline="")
        if self.banner_timer > 0 and self.state == "playing":
            c.create_text(WIDTH / 2, HEIGHT / 2 - 30,
                          text="BOSS INCOMING" if self.wave % 5 == 0 and self.boss_appeared else
                          "WAVE {}".format(self.wave),
                          fill=GOLD, font=("Menlo", 27, "bold"))

    def overlay(self, heading, subheading, details):
        c = self.canvas
        c.create_rectangle(95, 245, WIDTH - 95, 555,
                           fill="#0c1832", outline=CYAN, width=2)
        c.create_text(WIDTH / 2, 307, text=heading, fill=CYAN,
                      font=("Menlo", 32, "bold"))
        c.create_text(WIDTH / 2, 367, text=subheading, fill=WHITE,
                      font=("Menlo", 15, "bold"))
        for i, line in enumerate(details):
            c.create_text(WIDTH / 2, 425 + i * 32, text=line, fill=GOLD,
                          font=("Menlo", 12))

    def loop(self):
        now = time.perf_counter()
        dt = min(0.035, now - self.last_time)
        self.last_time = now
        self.canvas.delete("all")
        self.draw_background(dt)
        if self.state == "playing":
            self.update(dt)
        if self.state != "menu":
            self.draw_world()
            self.draw_ui()
        if self.state == "menu":
            self.overlay("NEON STRIKE", "DEFEND THE GALAXY",
                         ["ENTER  Start", "WASD / ARROWS  Move    SPACE / J  Fire",
                          "P  Pause    R  Restart    ESC  Quit"])
        elif self.state == "paused":
            self.overlay("PAUSED", "Mission on hold", ["Press P to resume", "Press R to restart"])
        elif self.state == "gameover":
            self.overlay("GAME OVER", "Final score: {:06d}".format(self.score),
                         ["Best score: {:06d}".format(self.best), "ENTER / R  Try again"])
        try:
            self.root.after(FPS_MS, self.loop)
        except tk.TclError:
            pass


def main():
    try:
        root = tk.Tk()
    except tk.TclError as exc:
        raise SystemExit("Could not open game window. Run from a Mac desktop session: " + str(exc))
    SpaceShooter(root)
    root.mainloop()


if __name__ == "__main__":
    main()
