"""Fine-tune MobileNetV2.  Folder layout:
dataset/{pothole,garbage,waterlogging,streetlight,other}/*.jpg
Usage:  python train.py dataset"""
import sys

import torch
from datasets import load_dataset
from transformers import AutoImageProcessor, AutoModelForImageClassification

BASE = "google/mobilenet_v2_1.0_224"
split = load_dataset("imagefolder", data_dir=sys.argv[1], split="train").train_test_split(
    test_size=0.2, seed=42, stratify_by_column="label")
names = split["train"].features["label"].names
processor = AutoImageProcessor.from_pretrained(BASE)
model = AutoModelForImageClassification.from_pretrained(
    BASE, num_labels=len(names), ignore_mismatched_sizes=True,
    id2label=dict(enumerate(names)), label2id={n: i for i, n in enumerate(names)})


def collate(rows):
    batch = processor([r["image"].convert("RGB") for r in rows], return_tensors="pt")
    batch["labels"] = torch.tensor([r["label"] for r in rows])
    return batch


train = torch.utils.data.DataLoader(split["train"], batch_size=16, shuffle=True, collate_fn=collate)
test = torch.utils.data.DataLoader(split["test"], batch_size=16, collate_fn=collate)
optimizer = torch.optim.AdamW(model.parameters(), lr=1e-4)
for epoch in range(8):
    model.train()
    for batch in train:
        model(**batch).loss.backward()
        optimizer.step()
        optimizer.zero_grad()
    model.eval()
    with torch.no_grad():
        right = sum((model(**b).logits.argmax(1) == b["labels"]).sum().item() for b in test)
    print(f"epoch {epoch + 1}: test accuracy {right / len(split['test']):.3f}")
model.save_pretrained("model")
processor.save_pretrained("model")
