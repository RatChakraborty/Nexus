"""Create (if needed) and upload the browser model folder to a Hugging Face model repo.

Usage: HF_HUB_DISABLE_XET=1 python upload.py FOLDER REPO_ID MODEL_CARD.md
Authentication comes from HF_TOKEN or the local Hugging Face login.
"""
import shutil, sys
from pathlib import Path

from huggingface_hub import HfApi

folder, repo_id, card = Path(sys.argv[1]), sys.argv[2], Path(sys.argv[3])
shutil.copy(card, folder / "README.md")
api = HfApi()
api.create_repo(repo_id, repo_type="model", private=False, exist_ok=True)
info = api.upload_folder(folder_path=str(folder), repo_id=repo_id, repo_type="model",
                         commit_message="Upload NEXUS on-device rewording model (4-bit ONNX)")
print(info)
