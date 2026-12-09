import { ImageResponse } from "next/og";

export const alt =
  "Apply for a loan online in Papua New Guinea with CCFLoans (Capital Crest Finance). Submit your application quickly and securely.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: 80,
        background: "#ffffff",
        borderLeft: "24px solid #ea580c",
      }}
    >
      <div style={{ fontSize: 96, fontWeight: 700, color: "#0f172a" }}>
        CCFLoans
      </div>
      <div style={{ marginTop: 24, fontSize: 44, color: "#475569" }}>
        Apply for a loan online in Papua New Guinea with CCFLoans (Capital Crest
        Finance). Submit your application quickly and securely.
      </div>
    </div>,
    size,
  );
}
