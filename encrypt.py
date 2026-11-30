#!/usr/bin/env python3
"""유림 오피스 데이터 암호화 (PBKDF2-HMAC-SHA256 + AES-GCM-256).

사용:
    python3 encrypt.py            # data_plain.json -> data.enc.json (비번 970722)
    python3 encrypt.py --decrypt  # 검증용: data.enc.json 복호화 결과를 출력만 함

data_plain.json 은 .gitignore 로 제외되어 GitHub 에 올라가지 않는다.
브라우저(index.html)는 Web Crypto API 로 같은 방식(PBKDF2 100,000회 → AES-GCM)으로 복호화한다.
"""
import argparse
import base64
import datetime
import hashlib
import json
import os
import sys

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

HERE = os.path.dirname(os.path.abspath(__file__))
PLAIN = os.path.join(HERE, "data_plain.json")
ENC = os.path.join(HERE, "data.enc.json")

PASSWORD = "970722"
ITERATIONS = 100_000
SALT_BYTES = 16
IV_BYTES = 12


def derive_key(password: str, salt: bytes, iterations: int = ITERATIONS) -> bytes:
    return hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations, dklen=32)


def encrypt(password: str = PASSWORD) -> dict:
    with open(PLAIN, "r", encoding="utf-8") as f:
        plaintext = f.read()
    json.loads(plaintext)  # JSON 형식 검증

    salt = os.urandom(SALT_BYTES)
    iv = os.urandom(IV_BYTES)
    key = derive_key(password, salt)
    ct = AESGCM(key).encrypt(iv, plaintext.encode("utf-8"), None)

    payload = {
        "v": 1,
        "kdf": "PBKDF2-HMAC-SHA256",
        "iterations": ITERATIONS,
        "cipher": "AES-GCM-256",
        "updated_at": datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=7))).isoformat(timespec="seconds"),
        "salt": base64.b64encode(salt).decode(),
        "iv": base64.b64encode(iv).decode(),
        "ct": base64.b64encode(ct).decode(),
    }
    with open(ENC, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
        f.write("\n")
    return payload


def decrypt(password: str = PASSWORD) -> str:
    with open(ENC, "r", encoding="utf-8") as f:
        payload = json.load(f)
    salt = base64.b64decode(payload["salt"])
    iv = base64.b64decode(payload["iv"])
    ct = base64.b64decode(payload["ct"])
    key = derive_key(password, salt, payload.get("iterations", ITERATIONS))
    return AESGCM(key).decrypt(iv, ct, None).decode("utf-8")


def main() -> int:
    ap = argparse.ArgumentParser(description="유림 오피스 데이터 암호화/복호화 검증")
    ap.add_argument("--decrypt", action="store_true", help="data.enc.json 복호화 결과 출력")
    ap.add_argument("--password", default=PASSWORD)
    args = ap.parse_args()

    if args.decrypt:
        try:
            print(decrypt(args.password))
        except Exception as exc:  # noqa: BLE001
            print(f"복호화 실패(비밀번호 오류 가능): {type(exc).__name__}", file=sys.stderr)
            return 1
        return 0

    payload = encrypt(args.password)
    print(f"암호화 완료 → {ENC}")
    print(f"  kdf={payload['kdf']} iterations={payload['iterations']} cipher={payload['cipher']}")
    print(f"  salt={len(base64.b64decode(payload['salt']))}B iv={len(base64.b64decode(payload['iv']))}B ct={len(base64.b64decode(payload['ct']))}B")
    try:
        assert json.loads(decrypt(args.password))
        print("  자체 검증: 복호화 OK")
    except Exception as exc:  # noqa: BLE001
        print(f"  자체 검증 실패: {exc}", file=sys.stderr)
        return 1
    try:
        decrypt(args.password + "x")
        print("  경고: 틀린 비밀번호로도 복호화됨", file=sys.stderr)
        return 1
    except Exception:  # noqa: BLE001
        print("  자체 검증: 틀린 비밀번호 거부 OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
