from pathlib import Path
from .connection import get_db_connection
from .migrate_schema import migrate_schema

SCHEMA_PATH = Path(__file__).parent / "schema.sql"


def init_db():
    conn = get_db_connection()  # Get a connection to the database
    with open(SCHEMA_PATH) as f:  # Open the schema file
        conn.executescript(f.read())  # Execute the schema file
    conn.commit()  # Commit the changes to the database
    conn.close()  # Close the connection to the database
    migrate_schema()