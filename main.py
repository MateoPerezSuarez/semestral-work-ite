"""Run Erasmus Budget from the command line, e.g. ``python main.py summary``."""

import sys

from src.cli import main

if __name__ == "__main__":
    sys.exit(main())
