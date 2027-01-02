"use client";

import React from "react";
import { Camera, X } from "lucide-react";

async function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 800;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas unavailable"));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function PhotoUploader({
  photos,
  onChange,
  max = 4,
}: {
  photos: string[];
  onChange: (next: string[]) => void;
  max?: number;
}) {
  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, max - photos.length);
    if (files.length === 0) return;
    const compressed = await Promise.all(files.map(compressImage));
    onChange([...photos, ...compressed].slice(0, max));
    e.target.value = "";
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="font-semibold text-slate-600 text-xs">
          Before-Service Damage Photos ({photos.length}/{max})
        </label>
        {photos.length < max && (
          <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0F1115] text-white text-[11px] font-semibold cursor-pointer hover:bg-slate-800">
            <Camera className="w-3 h-3 text-[#95C951]" />
            Add Photo
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleFiles}
              className="hidden"
            />
          </label>
        )}
      </div>

      {photos.length > 0 && (
        <div className="grid grid-cols-4 gap-2">
          {photos.map((src, idx) => (
            <div key={idx} className="relative group">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt={`Damage ${idx + 1}`}
                className="w-full h-16 object-cover rounded-xl border border-slate-200"
              />
              <button
                type="button"
                onClick={() => onChange(photos.filter((_, i) => i !== idx))}
                className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center shadow"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
