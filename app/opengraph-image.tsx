import { ImageResponse } from "next/og";

export const alt = "Pipr — Local-first PDF tools and workflows";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BRAND = {
  ink: "#18181B",
  paper: "#FAF8F5",
  red: "#FF6B6B",
  yellow: "#FFE66D",
  teal: "#4ECDC4",
  muted: "#52525B",
  line: "#D4D4D8",
};

const FEATURES = ["Merge", "Split", "Watermark", "Page numbers", "Workflows"];

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: BRAND.paper,
          padding: "64px 72px",
          fontFamily: "sans-serif",
          color: BRAND.ink,
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: -120,
            right: -80,
            width: 360,
            height: 360,
            borderRadius: 9999,
            background: "rgba(78,205,196,0.18)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: -140,
            left: 240,
            width: 320,
            height: 320,
            borderRadius: 9999,
            background: "rgba(255,230,109,0.35)",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: 220,
            left: -120,
            width: 260,
            height: 260,
            borderRadius: 9999,
            background: "rgba(255,107,107,0.14)",
          }}
        />

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            position: "relative",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: 16,
                background: BRAND.ink,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: BRAND.paper,
                fontSize: 30,
                fontWeight: 700,
              }}
            >
              P
            </div>
            <div style={{ fontSize: 34, fontWeight: 700, letterSpacing: -1 }}>
              Pipr
            </div>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "10px 18px",
              borderRadius: 9999,
              border: `1px solid ${BRAND.line}`,
              background: "rgba(255,255,255,0.7)",
              fontSize: 20,
              color: BRAND.muted,
            }}
          >
            <div
              style={{
                width: 10,
                height: 10,
                borderRadius: 9999,
                background: BRAND.red,
              }}
            />
            Local-first PDF studio
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 18,
            position: "relative",
            maxWidth: 920,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontSize: 74,
              fontWeight: 700,
              lineHeight: 1.05,
              letterSpacing: -2,
            }}
          >
            <div>Documents in.</div>
            <div>Clean files out.</div>
          </div>
          <div style={{ fontSize: 28, color: BRAND.muted, lineHeight: 1.4 }}>
            Merge, split, secure and number PDFs without uploading a single file.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 18,
            fontSize: 22,
            color: BRAND.muted,
            position: "relative",
          }}
        >
          {FEATURES.map((label, index) => (
            <div
              key={label}
              style={{ display: "flex", alignItems: "center", gap: 18 }}
            >
              {index > 0 ? (
                <div
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 9999,
                    background: "#A1A1AA",
                  }}
                />
              ) : null}
              <span>{label}</span>
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size }
  );
}
