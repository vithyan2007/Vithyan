"""Snake Neon - a self-contained graphical Snake game for macOS.

Run: python3 snake_game_mac.py
Requires only Tkinter, included with the Python installer at python.org.
"""

import random
import tkinter as tk

CELL = 24
COLS = 26
ROWS = 20
TOP = 72
BOTTOM = 62
WIDTH = COLS * CELL
HEIGHT = TOP + ROWS * CELL + BOTTOM

BG = "#071116"
BOARD = "#0c1a20"
GRID = "#11252b"
TEXT = "#e7faf4"
MUTED = "#8baaa5"
GREEN = "#48ed98"
GREEN_DARK = "#20a76b"
APPLE = "#ff6378"


class SnakeGame:
    def __init__(self):
        self.root = tk.Tk()
        self.root.title("Snake Neon — Python Game")
        self.root.resizable(False, False)
        self.root.configure(bg=BG)

        self.canvas = tk.Canvas(
            self.root, width=WIDTH, height=HEIGHT,
            bg=BG, highlightthickness=0,
        )
        self.canvas.pack()
        self.root.bind("<KeyPress>", self.on_key)

        self.best = 0
        self.timer = None
        self.reset()
        self.root.after(100, self.root.focus_force)

    def reset(self):
        if self.timer is not None:
            self.root.after_cancel(self.timer)
            self.timer = None
        middle = (COLS // 2, ROWS // 2)
        self.snake = [middle, (middle[0] - 1, middle[1]),
                      (middle[0] - 2, middle[1])]
        self.direction = (1, 0)
        self.next_direction = (1, 0)
        self.score = 0
        self.state = "ready"
        self.food = self.new_food()
        self.draw()

    def new_food(self):
        empty = [(x, y) for x in range(COLS) for y in range(ROWS)
                 if (x, y) not in self.snake]
        return random.choice(empty) if empty else None

    def on_key(self, event):
        key = event.keysym.lower()
        moves = {
            "up": (0, -1), "w": (0, -1),
            "down": (0, 1), "s": (0, 1),
            "left": (-1, 0), "a": (-1, 0),
            "right": (1, 0), "d": (1, 0),
        }

        if key == "escape":
            self.root.destroy()
        elif key == "r":
            self.reset()
            self.start()
        elif key in ("space", "return", "p"):
            if self.state in ("ready", "over", "won"):
                self.reset()
                self.start()
            elif self.state == "running":
                self.state = "paused"
                if self.timer is not None:
                    self.root.after_cancel(self.timer)
                    self.timer = None
                self.draw()
            else:
                self.start()
        elif key in moves:
            new_dir = moves[key]
            if new_dir != (-self.direction[0], -self.direction[1]):
                self.next_direction = new_dir
            if self.state == "ready":
                self.start()

    def start(self):
        if self.state == "running":
            return
        self.state = "running"
        self.draw()
        self.schedule_tick()

    def schedule_tick(self):
        if self.state == "running":
            delay = max(68, 145 - self.score * 4)
            self.timer = self.root.after(delay, self.tick)

    def tick(self):
        self.timer = None
        if self.state != "running":
            return

        self.direction = self.next_direction
        hx, hy = self.snake[0]
        dx, dy = self.direction
        head = (hx + dx, hy + dy)
        eating = head == self.food
        body_to_check = self.snake if eating else self.snake[:-1]

        if (not 0 <= head[0] < COLS or not 0 <= head[1] < ROWS
                or head in body_to_check):
            self.state = "over"
            self.draw()
            return

        self.snake.insert(0, head)
        if eating:
            self.score += 1
            self.best = max(self.best, self.score)
            self.food = self.new_food()
            if self.food is None:
                self.state = "won"
        else:
            self.snake.pop()

        self.draw()
        self.schedule_tick()

    def draw(self):
        c = self.canvas
        c.delete("all")
        c.create_rectangle(0, 0, WIDTH, HEIGHT, fill=BG, outline="")

        # Header
        c.create_text(20, 24, anchor="w", text="S N A K E  /  N E O N",
                      fill=GREEN, font=("Menlo", 19, "bold"))
        c.create_text(20, 51, anchor="w", text="EAT  •  GROW  •  SURVIVE",
                      fill=MUTED, font=("Menlo", 10))
        c.create_text(WIDTH - 20, 24, anchor="e",
                      text=f"SCORE  {self.score:03d}",
                      fill=TEXT, font=("Menlo", 17, "bold"))
        c.create_text(WIDTH - 20, 51, anchor="e",
                      text=f"BEST  {self.best:03d}",
                      fill=MUTED, font=("Menlo", 11))

        # Board and subtle grid
        c.create_rectangle(0, TOP, WIDTH, TOP + ROWS * CELL,
                           fill=BOARD, outline="")
        for x in range(0, WIDTH + 1, CELL):
            c.create_line(x, TOP, x, TOP + ROWS * CELL, fill=GRID)
        for y in range(TOP, TOP + ROWS * CELL + 1, CELL):
            c.create_line(0, y, WIDTH, y, fill=GRID)

        # Apple
        if self.food is not None:
            fx, fy = self.food
            x, y = fx * CELL, TOP + fy * CELL
            c.create_oval(x + 3, y + 3, x + CELL - 3, y + CELL - 3,
                          fill=APPLE, outline="#ff9ba9", width=2)
            c.create_oval(x + 8, y + 6, x + 12, y + 10,
                          fill="#fff1e8", outline="")

        # Snake, with a brighter head and small direction-facing eyes
        for index, (sx, sy) in enumerate(self.snake):
            x, y = sx * CELL, TOP + sy * CELL
            color = GREEN if index == 0 else GREEN_DARK
            c.create_rectangle(x + 2, y + 2, x + CELL - 2, y + CELL - 2,
                               fill=color, outline="#0b3027", width=1)
            if index == 0:
                dx, dy = self.direction
                if dx:
                    eye_x = x + (17 if dx > 0 else 7)
                    eye_positions = [(eye_x, y + 8), (eye_x, y + 16)]
                else:
                    eye_y = y + (17 if dy > 0 else 7)
                    eye_positions = [(x + 8, eye_y), (x + 16, eye_y)]
                for ex, ey in eye_positions:
                    c.create_oval(ex - 2, ey - 2, ex + 2, ey + 2,
                                  fill=BG, outline="")

        # Footer
        c.create_text(WIDTH // 2, HEIGHT - 37, text="ARROWS / WASD  MOVE",
                      fill=TEXT, font=("Menlo", 12, "bold"))
        c.create_text(WIDTH // 2, HEIGHT - 17,
                      text="SPACE / P  PAUSE     R  RESTART     ESC  EXIT",
                      fill=MUTED, font=("Menlo", 9))

        # Game-state overlays
        overlays = {
            "ready": ("READY TO SLITHER?", "PRESS SPACE OR AN ARROW KEY"),
            "paused": ("PAUSED", "PRESS SPACE TO CONTINUE"),
            "over": ("GAME OVER", "PRESS SPACE TO PLAY AGAIN"),
            "won": ("YOU WIN!", "PRESS SPACE TO PLAY AGAIN"),
        }
        if self.state in overlays:
            title, subtitle = overlays[self.state]
            center_y = TOP + ROWS * CELL // 2
            c.create_rectangle(40, center_y - 70, WIDTH - 40,
                               center_y + 70, fill=BG,
                               outline=GREEN, width=2)
            c.create_text(WIDTH // 2, center_y - 15, text=title,
                          fill=GREEN if self.state != "over" else APPLE,
                          font=("Menlo", 24, "bold"))
            c.create_text(WIDTH // 2, center_y + 28, text=subtitle,
                          fill=TEXT, font=("Menlo", 11))

    def run(self):
        self.root.mainloop()


if __name__ == "__main__":
    SnakeGame().run()
