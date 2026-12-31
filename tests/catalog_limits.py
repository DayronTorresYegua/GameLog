"""Exercise archive and stream limits without downloading or changing the catalog."""
import io
import os
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'server'))
import build_catalog as build
from validate_catalog import bounded_read


class CatalogLimits(unittest.TestCase):
    def test_stream(self):
        for size in (7, 8):
            self.assertEqual(len(b''.join(bounded_read(io.BytesIO(b'x' * size), 8))), size)
        with self.assertRaises(ValueError):
            list(bounded_read(io.BytesIO(b'x' * 9), 8))

    def test_previous_files_survive(self):
        before = Path.cwd()
        with tempfile.TemporaryDirectory() as folder:
            os.chdir(folder)
            try:
                paths = [Path('server/catalog.json.gz'), Path('src/systems.js')]
                for path in paths:
                    path.parent.mkdir()
                    path.write_bytes(b'original')
                with zipfile.ZipFile('.metadata.zip', 'w') as package:
                    package.writestr('Metadata.xml', '<LaunchBox/>')
                for attr, maximum in [('MAX_XML', 10), ('MAX_ZIP', 10), ('MAX_XML', 100)]:
                    with patch.object(build, attr, maximum), self.assertRaises(ValueError):
                        build.build()
                    for path in paths:
                        self.assertEqual(path.read_bytes(), b'original')
            finally:
                os.chdir(before)


if __name__ == '__main__':
    unittest.main()
