import "dotenv/config";
import express from "express";
import cors from "cors";
import { AccessToken } from "livekit-server-sdk";

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

if (!process.env.LIVEKIT_API_KEY || !process.env.LIVEKIT_API_SECRET) {
  throw new Error("LIVEKIT API keys missing");
}
if (!process.env.LIVEKIT_URL) {
  throw new Error("LIVEKIT_URL missing");
}

app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.post("/api/token", async (req, res) => {
  try {
    const { roomName, participantName, role = "publisher" } = req.body;

    if (!roomName || !participantName) {
      return res.status(400).json({
        error: "roomName and participantName are required",
      });
    }

    const token = new AccessToken(
      process.env.LIVEKIT_API_KEY,
      process.env.LIVEKIT_API_SECRET,
      {
        identity: participantName,
        name: participantName,
        ttl: "10m", // 10 minutes
      }
    );

    // ---- Role-based grants ----
    let videoGrant;

    switch (role) {
      case "subscriber":
        videoGrant = {
          room: roomName,
          roomJoin: true,
          canSubscribe: true,
          canPublish: false,
          canPublishData: false,
        };
        break;

      case "camera-only":
        videoGrant = {
          room: roomName,
          roomJoin: true,
          canSubscribe: true,
          canPublish: true,
          canPublishSources: ["camera"],
        };
        break;

      case "admin":
        videoGrant = {
          room: roomName,
          roomJoin: true,
          roomAdmin: true,
          canPublish: true,
          canSubscribe: true,
          canPublishData: true,
        };
        break;

      default: // publisher
        videoGrant = {
          room: roomName,
          roomJoin: true,
          canPublish: true,
          canSubscribe: true,
          canPublishData: true,
        };
    }

    token.addGrant(videoGrant);

    const jwt = await token.toJwt();

    res.json({
      token: jwt,
      livekitUrl: process.env.LIVEKIT_URL,
      role,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Token generation failed" });
  }
});

app.listen(port, "0.0.0.0", () => {
  console.log(`🚀 LiveKit token server running on ${port}`);
});
