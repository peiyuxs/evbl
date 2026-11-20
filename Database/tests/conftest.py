import sys
from pathlib import Path

# Add the Database directory to sys.path so relative imports work
db_root = Path(__file__).parent.parent
if str(db_root) not in sys.path:
    sys.path.insert(0, str(db_root))
