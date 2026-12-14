require("dotenv").config();
const express = require("express");
const path = require("path");
const zlib = require("zlib");
const session = require("express-session");
const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const { User, Bookmark, Watchlist, WatchHistory } = require("./db.cjs");

const app = express();
app.use(express.json());

// Lightweight gzip compression for text, JSON, JS, CSS, and SVG responses
app.use((req, res, next) => {
  const acceptEncoding = req.headers["accept-encoding"] || "";
  if (!/\bgzip\b/i.test(acceptEncoding)) return next();

  const origWrite = res.write.bind(res);
  const origEnd = res.end.bind(res);
  const chunks = [];
  let bypassed = false;

  function shouldCompress() {
    if (res.getHeader("Content-Encoding")) return false;
    const ct = String(res.getHeader("Content-Type") || "");
    return /^(text\/|application\/(json|javascript|xml)|image\/svg\+xml)/i.test(ct);
  }

  res.write = function (chunk, encoding, cb) {
    if (bypassed) return origWrite(chunk, encoding, cb);
    if (!res.headersSent && !shouldCompress()) {
      bypassed = true;
      return origWrite(chunk, encoding, cb);
    }
    if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
    if (typeof cb === "function") cb();
    return true;
  };

  res.end = function (chunk, encoding, cb) {
    if (bypassed) return origEnd(chunk, encoding, cb);
    if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
    const buffer = Buffer.concat(chunks);
    if (!shouldCompress() || buffer.length < 512) {
      if (buffer.length && !res.headersSent) res.setHeader("Content-Length", buffer.length);
      return origEnd(buffer, cb);
    }
    zlib.gzip(buffer, (err, compressed) => {
      if (err) return origEnd(buffer, cb);
      res.setHeader("Content-Encoding", "gzip");
      res.setHeader("Vary", "Accept-Encoding");
      res.setHeader("Content-Length", compressed.length);
      origEnd(compressed, cb);
    });
  };

  next();
});

const port = 5200;

app.use(
  session({
    secret: process.env.SESSION_SECRET || "super_secret_key",
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false },
  }),
);

app.use(passport.initialize());
app.use(passport.session());

passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((user, done) => done(null, user));

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: "/auth/google/callback",
        proxy: true,
      },
      function (accessToken, refreshToken, profile, done) {
        return done(null, profile);
      },
    ),
  );
}

app.get(
  "/auth/google",
  passport.authenticate("google", { scope: ["profile", "email"] }),
);

app.get(
  "/auth/google/callback",
  passport.authenticate("google", { failureRedirect: "/" }),
  (req, res) => {
    res.redirect("/");
  },
);

app.get("/api/current_user", (req, res) => {
  res.json(req.user || null);
});

app.get("/logout", (req, res, next) => {
  req.logout((err) => {
    if (err) {
      return next(err);
    }
    res.redirect("/");
  });
});

const requireAuth = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
};

app.get("/api/bookmarks", requireAuth, async (req, res) => {
  try {
    const bookmarks = await Bookmark.find({ userId: req.user.id });
    res.json(bookmarks);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/bookmarks", requireAuth, async (req, res) => {
  const { tmdbId, mediaType } = req.body;
  try {
    const bookmark = new Bookmark({ userId: req.user.id, tmdbId, mediaType });
    await bookmark.save();
    res.json({ success: true, bookmark });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/bookmarks", requireAuth, async (req, res) => {
  const { tmdbId, mediaType } = req.body;
  try {
    await Bookmark.deleteOne({ userId: req.user.id, tmdbId, mediaType });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/watchlists", requireAuth, async (req, res) => {
  try {
    const watchlists = await Watchlist.find({ userId: req.user.id });
    res.json(watchlists);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/watchlists", requireAuth, async (req, res) => {
  const { name } = req.body;
  try {
    const watchlist = new Watchlist({ userId: req.user.id, name, items: [] });
    await watchlist.save();
    res.json(watchlist);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/watchlists/add", requireAuth, async (req, res) => {
  const { listIds, tmdbId, mediaType } = req.body;
  try {
    await Watchlist.updateMany(
      { _id: { $in: listIds }, userId: req.user.id },
      { $addToSet: { items: { tmdbId, mediaType } } },
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/history", requireAuth, async (req, res) => {
  const {
    tmdbId,
    mediaType,
    season,
    episode,
    progress,
    currentTime,
    duration,
  } = req.body;
  try {
    const filter = {
      userId: req.user.id,
      tmdbId,
      mediaType,
      season: season || null,
      episode: episode || null,
    };
    const update = {
      progress,
      currentTime,
      duration,
      lastWatchedAt: Date.now(),
    };
    const history = await WatchHistory.findOneAndUpdate(filter, update, {
      new: true,
      upsert: true,
    });
    res.json(history);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/history", requireAuth, async (req, res) => {
  try {
    const history = await WatchHistory.find({ userId: req.user.id }).sort({
      lastWatchedAt: -1,
    });
    res.json(history);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Backward compat: redirect old /page?type=movie&id=X to /movie/X
app.get("/page", (req, res) => {
  const { type, id } = req.query;
  if (type && id) {
    return res.redirect(`/${type}/${id}`);
  }
  res.redirect("/");
});

// Serve the React SPA build with long-lived immutable caching for hashed assets
app.use(
  express.static("./Frontend/dist", {
    etag: true,
    lastModified: true,
    setHeaders(res, filePath) {
      if (filePath.includes(`${path.sep}assets${path.sep}`)) {
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      } else if (filePath.endsWith(".html")) {
        res.setHeader("Cache-Control", "no-cache");
      }
    },
  }),
);

// Catch-all: let React Router handle all frontend routes
app.get("/{*path}", (req, res) => {
  res.sendFile(path.resolve("./Frontend/dist/index.html"));
});

app.listen(port, () => {
  console.log(`Started listening on port ${port}...`);
});
