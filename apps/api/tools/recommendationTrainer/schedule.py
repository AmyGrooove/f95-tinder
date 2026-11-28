from datetime import datetime, time, timedelta, timezone
import subprocess
import sys
from time import sleep


def run_daily() -> None:
    while True:
        now = datetime.now(timezone.utc)
        next_run = datetime.combine(now.date() + timedelta(days=1), time(), timezone.utc)
        while (remaining := (next_run - datetime.now(timezone.utc)).total_seconds()) > 0:
            sleep(min(remaining, 60))

        result = subprocess.run([sys.executable, "main.py", "--save-to-mongo"], check=False)
        if result.returncode != 0:
            print(f"Trainer exit code: {result.returncode}", file=sys.stderr)


if __name__ == "__main__":
    run_daily()
