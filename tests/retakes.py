"""Exercise ZIP intake, stale scans, and lossless staging without private artist files."""
import hashlib
import json
from pathlib import Path
import struct
import sys
from tempfile import TemporaryDirectory
from unittest import TestCase, main
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
from retakes import SLOTS, add_marks, intake  # noqa: E402


def split(glb):
    size = struct.unpack_from("<I", glb, 12)[0]
    return json.loads(glb[20:20 + size]), glb[20 + size:]


def store(meta, binary):
    data = json.dumps(meta).encode("utf-8")
    data += b" " * (-len(data) % 4)
    return struct.pack("<4sIII4s", b"glTF", 2, len(data) + len(binary) + 20, len(data), b"JSON") + data + binary


def model(label):
    # Reuse a small test payload. Fixture identities are never shipped.
    meta, binary = split((ROOT / "assets/models/hd_safe.glb").read_bytes())
    meta["nodes"][0]["name"] = "tripo_node_" + label
    return store(meta, binary)


class RetakeTests(TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.folder = Path(temp.name)
        self.scans = {name: model("test-" + name) for name in SLOTS}
        self.dest = self.folder / "staging"
        self.archive = self.folder / "test.zip"

    def run_import(self):
        with ZipFile(self.archive, "w") as z:
            for name, data in self.scans.items():
                z.writestr("Tripo/" + name, data)
            z.writestr("__MACOSX/hd_vito.glb", b"ignored")
            z.writestr("README", b"not a model")
        return intake(self.archive, self.dest)

    def test_sources_are_byte_identical_and_unique(self):
        rows = self.run_import()
        self.assertEqual(set(p.name for p in self.dest.iterdir()), set(SLOTS) | {"retakes.json"})
        self.assertEqual(rows["hd_vito.glb"]["slot"], "vito")
        self.assertEqual(len({s for row in rows.values() for s in row["shots"]}), 9)
        for key, expected in self.scans.items():
            self.assertEqual((self.dest / key).read_bytes(), expected)
            self.assertEqual(rows[key]["sha256"], hashlib.sha256(expected).hexdigest())
        with self.assertRaises(FileExistsError):
            self.run_import()

    def test_missing_duplicate_traversal_and_repeated_node(self):
        for name in ("missing", "duplicate", "path", "same"):
            with self.subTest(name=name):
                original = self.scans.copy()
                if name == "missing":
                    del self.scans["hd_receipt_paw.glb"]
                if name == "duplicate":
                    self.scans["other/hd_safe.glb"] = self.scans["hd_safe.glb"]
                if name == "path":
                    self.scans["../hd_vito.glb"] = self.scans.pop("hd_vito.glb")
                if name == "same":
                    self.scans["hd_safe.glb"] = self.scans["cash_bundle.glb"]
                with self.assertRaises(ValueError):
                    self.run_import()
                self.assertFalse(self.dest.exists())
                self.assertFalse((self.folder / "hd_vito.glb").exists())
                self.scans = original

    def test_previous_cast_and_props_block_the_whole_batch(self):
        for label in ("e97b1002", "1e907e6f", "4014eb45", "be72e0fd", "856431a2"):
            self.scans["hd_vito.glb"] = model(label)
            with self.assertRaisesRegex(ValueError, "previous"):
                self.run_import()
            self.assertFalse(self.dest.exists())

    def test_existing_other_prop_cannot_replace_cash(self):
        self.scans["cash_bundle.glb"] = (ROOT / "assets/models/hd_cash_register.glb").read_bytes()
        with self.assertRaisesRegex(ValueError, "previous"):
            self.run_import()
        self.assertFalse(self.dest.exists())

    def test_incomplete_binary_and_external_texture(self):
        self.scans["cash_bundle.glb"] = self.scans["cash_bundle.glb"][:-4]
        with self.assertRaisesRegex(ValueError, "complete"):
            self.run_import()
        meta, binary = split(model("test"))
        meta["images"][1]["uri"] = "example.png"
        self.scans["cash_bundle.glb"] = store(meta, binary)
        with self.assertRaisesRegex(ValueError, "embedded"):
            self.run_import()
        self.assertFalse(self.dest.exists())

    def test_marks_do_not_reencode_the_negative(self):
        self.run_import()
        raw = self.dest / "hd_vito.glb"
        target = self.folder / "vito.glb"
        marks = {"eyes": [.84, .12]}
        add_marks(raw, target, marks)
        meta, bin_chunk = split(target.read_bytes())
        self.assertEqual(split(raw.read_bytes())[1], bin_chunk)
        self.assertEqual(meta["nodes"][0]["extras"]["noirVito"], marks)
        self.assertEqual(raw.read_bytes(), self.scans["hd_vito.glb"])


if __name__ == "__main__":
    main()
