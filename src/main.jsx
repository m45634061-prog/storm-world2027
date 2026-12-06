import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { supabase } from "./supabase";
import "./style.css";

const categories = [
  "الكل",
  "الفيزياء",
  "الفلك",
  "الأحياء",
  "الكيمياء",
  "التقنية",
  "الروبوتات",
  "الهندسة",
  "الرياضيات",
];

function normalizeStormCloudUrl(value = "") {
  let input = String(value).trim().replace(/\s+/g, "");
  if (!input) throw new Error("empty-url");

  // Remove duplicated protocol prefixes such as https://https://example.com.
  input = input.replace(/^(https?:\/\/)+(https?:\/\/)/i, "$2");

  // Repair a missing slash in the scheme and add HTTPS when it is omitted.
  if (/^https?:\/[^/]/i.test(input)) {
    input = input.replace(/^https?:\//i, (match) => `${match.slice(0, -1)}//`);
  } else if (/^https?:[^/]/i.test(input)) {
    input = input.replace(/^https?:/i, (match) => `${match}//`);
  }
  if (!/^https?:\/\//i.test(input)) input = `https://${input}`;

  let parsed = new URL(input);

  // Repair legacy entries where the duplicated scheme was interpreted as a hostname.
  if (/^https?$/i.test(parsed.hostname) && parsed.pathname.startsWith("//")) {
    const repaired = `${parsed.protocol}//${parsed.pathname.slice(2)}${parsed.search}${parsed.hash}`;
    parsed = new URL(repaired);
  }

  if (!["http:", "https:"].includes(parsed.protocol) || !parsed.hostname || /^https?$/i.test(parsed.hostname)) {
    throw new Error("invalid-url");
  }
  return parsed.href;
}

function getPostLinkPreview(content = "") {
  const match = content.match(/https?:\/\/[^\s<>()]+/i);
  if (!match) return null;
  try {
    const url = new URL(match[0].replace(/[.,!?؛،]+$/, ""));
    return { href: url.href, host: url.hostname.replace(/^www\./, "") };
  } catch {
    return null;
  }
}

function App() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [stormAiAccess, setStormAiAccess] = useState(false);
const [stormAiRole, setStormAiRole] = useState("");
  const [message, setMessage] = useState("");
  const [toast, setToast] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState([]);
  const [loading, setLoading] = useState(false);

  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isSignupOpen, setIsSignupOpen] = useState(false);
  const [isPublishOpen, setIsPublishOpen] = useState(false);
  const [isContentTypeOpen, setIsContentTypeOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState("appearance");

  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("storm-theme") === "light"
        ? "light"
        : "dark";
    } catch {
      return "dark";
    }
  });

  const [posts, setPosts] = useState([]);
  const [postsLoading, setPostsLoading] = useState(false);
  const [postContent, setPostContent] = useState("");
  const [postFile, setPostFile] = useState(null);
  const [postCategory, setPostCategory] = useState("عام");
  const [activeCategory, setActiveCategory] = useState("الكل");
