"""Audit canonical slots, reference GLBs and distant alternates without decoding or rewriting a mesh."""

import argparse
import csv
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
RECORDED = json.loads((ROOT / "docs/masters.json").read_text())
HASH = lambda data: hashlib.sha256(data).hexdigest()


def dimensions(data):
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return struct.unpack_from(">II", data, 16)
    if data[:2] == b"\xff\xd8":
        at = 2
        while at + 8 < len(data) and data[at] == 255:
            marker = data[at+1]
            if marker in (0xC0, 0xC1, 0xC2, 0xC3):
                h, w = struct.unpack_from(">HH", data, at+5)
                return w, h
            at += 2 + int.from_bytes(data[at+2:at+4], "big")
    raise ValueError("Unexpected texture encoding")


def audit(content):
    magic, version, length, json_length = struct.unpack_from("<4s3I", content)
    if (magic, version, length) != (b"glTF", 2, len(content)):
        raise ValueError("Unexpected GLB")
    meta = json.loads(content[20:20+json_length])
    faces = 0
    for mesh in meta["meshes"]:
        for primitive in mesh["primitives"]:
            if primitive.get("mode", 4) != 4:
                raise ValueError("Expected triangle list")
            accessor = primitive.get("indices", primitive["attributes"]["POSITION"])
            faces += meta["accessors"][accessor]["count"] // 3
    sizes, images = [], []
    for image in meta.get("images", []):
        view = meta["bufferViews"][image["bufferView"]]
        start = 28 + json_length + view.get("byteOffset", 0)
        data = content[start:start+view["byteLength"]]
        sizes.append("%sx%s" % dimensions(data))
        images.append(HASH(data))
    material = meta.get("materials", [{}])[0]
    pbr = material.get("pbrMetallicRoughness", {})
    maps = [pbr.get("baseColorTexture"), material.get("normalTexture"), pbr.get("metallicRoughnessTexture")]
    maps = [sizes[meta["textures"][m["index"]]["source"]] if m else "—" for m in maps]
    return [faces, *maps, len(content)], sorted(images)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", default="beece308cc6213eb9fb87c5f150ab06c8f5deaf0",
                        help="prior Git revision or a directory with the old GLBs")
    parser.add_argument("--original", type=Path, help="original exports named by slot, optional")
    parser.add_argument("--out", type=Path)
    args = parser.parse_args()
    stream = args.out.open("w", encoding="utf-8-sig", newline="") if args.out else sys.stdout
    writer = csv.writer(stream, lineterminator="\n")
    columns = ["삼각형", "색상", "노멀", "금속·거칠기", "바이트"]
    writer.writerow(["슬롯", "확인한 원본"] + [a+" "+b for a in ["원본", "v4.2.2", "v4.3", "원경"] for b in columns]
                    + ["원본 SHA256", "현재 SHA256", "원본 이미지 일치 수", "검수 메모"])
    notes = {
        "camera.glb": "원본 상부 다이얼과 렌즈통 왜곡. 렌즈와 다이얼 각인은 실시간 재질에서 보정.",
        "luca.glb": "전체 메시. 수염이 얼굴에 붙은 원본. 추가 클로즈업은 수염 분리 권장.",
        "mara.glb": "전체 메시. 다리·귀·옷깃은 리깅된 정적 스캔.",
        "vito.glb": "기존 고양이 원본. 눈 반사와 정장 보정. 새 HD 교체본 미확인. 우선 교체 후보.",
        "boss.glb": "진열장 전용. 이전 고양이 원본의 삼각형 수 한계.",
        "hd_contract_set.glb": "원본 표제 오자. 실시간 재질에서 교정.",
        "hd_coat_rack.glb": "가게 뒷벽은 원경용. 비토의 모자는 4K 원본에서 23,539개 삼각형을 추출.",
        "hd_loupe_tools.glb": "자석 21,550개와 시약병 12,690개 삼각형. 감정대와 가게에서 원본 맵을 공유.",
        "hd_key_board.glb": "전경의 움직이는 열쇠 2,454개 삼각형을 원본에서 추출.",
        "hd_hand_closeup.glb": "원본 종이 10,865개 삼각형을 15장으로 쌓아 가상 지폐를 인쇄. 전용 지폐 묶음과 앞발 교체본 미확인.",
        "hd_telephone.glb": "기존 원본. 다이얼 홈 9곳에 숫자 보정. 새 교체본 미확인.",
        "hd_safe.glb": "기존 원본. 눈금을 추가했으나 손잡이와 축이 붙어 보임. 새 교체본 미확인."
    }
    for file, expected in RECORDED.items():
        current = (ROOT / "assets/models" / file).read_bytes()
        web, maps = audit(current)
        if (maps != expected["imageDigests"] or HASH(current) != expected["master"]["sha256"]
                or web[0] != expected["geometry"]["triangles"]):
            raise ValueError("Master drift in " + file)
        artist = expected["artist"]
        # Without the private source, sizes come from the exact same encoded
        # images and the import manifest's independently checked triangle count.
        source = [*web[:-1], artist["bytes"]]
        if args.original:
            raw = (args.original / file).read_bytes()
            measurement, images = audit(raw)
            if HASH(raw) != artist["sha256"] or source != measurement or images != maps:
                raise ValueError("Original mismatch for " + file)
        old = ((Path(args.base)/file).read_bytes() if Path(args.base).is_dir() else
               subprocess.check_output(["git", "show", args.base+":assets/models/"+file], cwd=ROOT))
        distant = ROOT / "assets/distance" / file
        room = audit(distant.read_bytes())[0] if distant.is_file() else [""] * 5
        writer.writerow([file, artist.get("file", file), *source, *audit(old)[0], *web, *room,
                         artist["sha256"], HASH(current), len(maps), notes.get(file, "")])
    if args.out:
        stream.close()


if __name__ == "__main__":
    main()
