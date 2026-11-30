
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { supabase } from "./supabase";
import "./style.css";

function App() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isSignupOpen, setIsSignupOpen] = useState(false);

  const [posts, setPosts] = useState([]);
  const [postsLoading, setPostsLoading] = useState(false);
  const [postContent, setPostContent] = useState("");
  const [postFile, setPostFile] = useState(null);
  const [publishing, setPublishing] = useState(false);
  const [commentDrafts, setCommentDrafts] = useState({});
  const [activeTab, setActiveTab] = useState("home");

  useEffect(() => {
    let active = true;

    async function loadProfile(currentUser) {
      if (!currentUser) {
        if (active) setProfile(null);
        return;
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", currentUser.id)
        .single();

      if (!active) return;

      if (error) {
        console.error("Profile loading error:", error.message);
        setProfile(null);
      } else {
        setProfile(data);
      }
    }

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        console.error("Session loading error:", error.message);
        return;
      }

      if (!active) return;

      const currentUser = data.session?.user ?? null;
      setUser(currentUser);
      loadProfile(currentUser);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const currentUser = session?.user ?? null;

      if (active) {
        setUser(currentUser);
        loadProfile(currentUser);

        if (currentUser) {
          setIsLoginOpen(false);
          setIsSignupOpen(false);
        }
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (user) {
      loadPosts();
    } else {
      setPosts([]);
    }
  }, [user]);

  async function loadPosts() {
    setPostsLoading(true);

    try {
      const { data: postData, error: postError } = await supabase
        .from("posts")
        .select("*")
        .order("created_at", { ascending: false });

      if (postError) throw postError;

      if (!postData || postData.length === 0) {
        setPosts([]);
        return;
      }

      const postIds = postData.map((post) => post.id);
      const userIds = [...new Set(postData.map((post) => post.user_id))];

      const [profilesResult, likesResult, commentsResult] =
        await Promise.all([
          supabase
            .from("profiles")
            .select("id, username, display_name")
            .in("id", userIds),

          supabase
            .from("post_likes")
            .select("post_id, user_id")
            .in("post_id", postIds),

          supabase
            .from("post_comments")
            .select("id, post_id, user_id, content, created_at")
            .in("post_id", postIds)
            .order("created_at", { ascending: true }),
        ]);

      if (profilesResult.error) throw profilesResult.error;
      if (likesResult.error) throw likesResult.error;
      if (commentsResult.error) throw commentsResult.error;

      const profileMap = {};

      (profilesResult.data || []).forEach((item) => {
        profileMap[item.id] = item;
      });

      const likesMap = {};

      (likesResult.data || []).forEach((like) => {
        if (!likesMap[like.post_id]) {
          likesMap[like.post_id] = [];
        }

        likesMap[like.post_id].push(like);
      });

      const commentsMap = {};

      (commentsResult.data || []).forEach((comment) => {
        if (!commentsMap[comment.post_id]) {
          commentsMap[comment.post_id] = [];
        }

        commentsMap[comment.post_id].push(comment);
      });

      const commentUserIds = [
        ...new Set(
          (commentsResult.data || []).map((item) => item.user_id)
        ),
      ];

      let commentProfiles = {};

      if (commentUserIds.length > 0) {
        const { data: commentProfileData, error } = await supabase
          .from("profiles")
          .select("id, username, display_name")
          .in("id", commentUserIds);

        if (error) throw error;

        (commentProfileData || []).forEach((item) => {
          commentProfiles[item.id] = item;
        });
      }

      const finalPosts = postData.map((post) => ({
        ...post,
        author: profileMap[post.user_id],
        likes: likesMap[post.id] || [],
        comments: (commentsMap[post.id] || []).map((comment) => ({
          ...comment,
          author: commentProfiles[comment.user_id],
        })),
      }));

      setPosts(finalPosts);
    } catch (error) {
      console.error("Posts loading error:", error.message);
      setMessage("تعذّر تحميل المنشورات: " + error.message);
    } finally {
      setPostsLoading(false);
    }
  }

  function usernameEmail(value) {
    return `${value.trim().toLowerCase()}@users.stormworld.invalid`;
  }

  function validateUsername(value) {
    return /^[a-zA-Z0-9_]{3,20}$/.test(value);
  }

  async function handleLogin(event) {
    event.preventDefault();
    setMessage("");

    const cleanUsername = username.trim().toLowerCase();

    if (!validateUsername(cleanUsername)) {
      setMessage(
        "اسم المستخدم يجب أن يكون من 3 إلى 20 حرفاً أو رقماً أو _"
      );
      return;
    }

    if (password.length < 8) {
      setMessage("كلمة المرور يجب أن تحتوي على 8 أحرف على الأقل.");
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: usernameEmail(cleanUsername),
        password,
      });

      if (error) throw error;

      setMessage("");
      setUsername("");
      setPassword("");
      setIsLoginOpen(false);
    } catch (error) {
      setMessage(
        error.message === "Invalid login credentials"
          ? "اسم المستخدم أو كلمة المرور غير صحيحة."
          : error.message
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleSignup(event) {
    event.preventDefault();
    setMessage("");

    const cleanUsername = username.trim().toLowerCase();

    if (!validateUsername(cleanUsername)) {
      setMessage(
        "اسم المستخدم يجب أن يكون من 3 إلى 20 حرفاً أو رقماً أو _"
      );
      return;
    }

    if (password.length < 8) {
      setMessage("كلمة المرور يجب أن تحتوي على 8 أحرف على الأقل.");
      return;
    }

    if (password !== confirmPassword) {
      setMessage("كلمتا المرور غير متطابقتين.");
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email: usernameEmail(cleanUsername),
        password,
        options: {
          data: { username: cleanUsername },
        },
      });

      if (error) throw error;

      if (data.session) {
        setMessage("");
        setIsSignupOpen(false);
        setUsername("");
        setPassword("");
        setConfirmPassword("");
      } else {
        setMessage("تم إنشاء الحساب. لم يتم تسجيل الدخول تلقائياً.");
      }
    } catch (error) {
      setMessage(
        error.message.toLowerCase().includes("already")
          ? "اسم المستخدم مستخدم بالفعل."
          : error.message
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      setMessage(error.message);
    } else {
      setUser(null);
      setProfile(null);
      setPosts([]);
      setMessage("");
    }
  }

  async function handlePublish(event) {
    event.preventDefault();

    if (!postContent.trim()) {
      setMessage("اكتب نص المنشور أولاً.");
      return;
    }

    setPublishing(true);
    setMessage("");

    try {
      let mediaUrl = null;
      let mediaType = null;

      if (postFile) {
        const allowedTypes = [
          "image/jpeg",
          "image/png",
          "image/webp",
          "image/gif",
          "video/mp4",
          "video/webm",
        ];

        if (!allowedTypes.includes(postFile.type)) {
          throw new Error("نوع الملف غير مدعوم.");
        }

        if (postFile.size > 100 * 1024 * 1024) {
          throw new Error("حجم الملف يجب ألا يتجاوز 100 ميغابايت.");
        }

        mediaType = postFile.type.startsWith("image/")
          ? "image"
          : "video";

        const extension = postFile.name.split(".").pop();
        const filePath = `${user.id}/${Date.now()}.${extension}`;

        const { error: uploadError } = await supabase.storage
          .from("post-media")
          .upload(filePath, postFile, {
            contentType: postFile.type,
          });

        if (uploadError) throw uploadError;

        const { data: urlData } = supabase.storage
          .from("post-media")
          .getPublicUrl(filePath);

        mediaUrl = urlData.publicUrl;
      }

      const { error } = await supabase.from("posts").insert({
        user_id: user.id,
        content: postContent.trim(),
        media_url: mediaUrl,
        media_type: mediaType,
      });

      if (error) throw error;

      setPostContent("");
      setPostFile(null);

      const fileInput = document.getElementById("post-file");
      if (fileInput) fileInput.value = "";

      await loadPosts();
      setMessage("تم نشر منشورك بنجاح.");
    } catch (error) {
      setMessage("تعذّر نشر المنشور: " + error.message);
    } finally {
      setPublishing(false);
    }
  }

  async function toggleLike(post) {
    const alreadyLiked = post.likes.some(
      (like) => like.user_id === user.id
    );

    try {
      if (alreadyLiked) {
        const { error } = await supabase
          .from("post_likes")
          .delete()
          .eq("post_id", post.id)
          .eq("user_id", user.id);

        if (error) throw error;
      } else {
        const { error } = await supabase.from("post_likes").insert({
          post_id: post.id,
          user_id: user.id,
        });

        if (error) throw error;
      }

      await loadPosts();
    } catch (error) {
      setMessage("تعذّر تحديث الإعجاب: " + error.message);
    }
  }

  async function addComment(postId) {
    const content = (commentDrafts[postId] || "").trim();

    if (!content) return;

    try {
      const { error } = await supabase.from("post_comments").insert({
        post_id: postId,
        user_id: user.id,
        content,
      });

      if (error) throw error;

      setCommentDrafts((previous) => ({
        ...previous,
        [postId]: "",
      }));

      await loadPosts();
    } catch (error) {
      setMessage("تعذّر إضافة التعليق: " + error.message);
    }
  }

  async function sharePost(post) {
    const shareData = {
      title: "منشور من Storm World",
      text: post.content,
      url: window.location.href,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(
          `${post.content}\n${window.location.href}`
        );

        setMessage("تم نسخ نص المنشور والرابط.");
      } else {
        setMessage("المشاركة غير مدعومة في هذا المتصفح.");
      }
    } catch (error) {
      if (error.name !== "AbortError") {
        setMessage("تعذّرت مشاركة المنشور.");
      }
    }
  }

  function closeModals() {
    setIsLoginOpen(false);
    setIsSignupOpen(false);
    setMessage("");
    setPassword("");
    setConfirmPassword("");
  }

  const displayedUsername =
    profile?.username ||
    user?.user_metadata?.username ||
    "عضو العاصفة";

  function formatDate(date) {
    return new Date(date).toLocaleString("ar-DZ", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  function openLogin() {
    closeModals();
    setIsLoginOpen(true);
  }

  function openSignup() {
    closeModals();
    setIsSignupOpen(true);
  }

  return (
    <main>
      {!user ? (
        <>
          <nav className="navbar">
            <h2 className="brand">
              <img
                src="/storm-logo.jpg"
                alt="Storm World"
                className="logo"
              />
              STORM WORLD
            </h2>

            <div className="nav-links">
              <a href="/">الرئيسية</a>
              <a href="#community">المجتمع</a>
              <a href="#science">العلوم</a>
              <a href="#innovation">الابتكار</a>
            </div>

            <div className="nav-actions">
              <button
                type="button"
                className="login-link"
                style={loginButtonStyle}
                onClick={openLogin}
              >
                تسجيل الدخول
              </button>

              <button
                type="button"
                className="signup-link"
                onClick={openSignup}
              >
                إنشاء حساب
              </button>
            </div>
          </nav>

          {isLoginOpen && (
            <div
              className="auth-modal-backdrop"
              onClick={closeModals}
              style={backdropStyle}
            >
              <section
                className="auth-card"
                role="dialog"
                aria-modal="true"
                onClick={(event) => event.stopPropagation()}
                style={modalStyle}
              >
                <button
                  type="button"
                  onClick={closeModals}
                  aria-label="إغلاق"
                  style={closeButtonStyle}
                >
                  ×
                </button>

                <h2>تسجيل الدخول إلى Storm World</h2>

                <form onSubmit={handleLogin}>
                  <label htmlFor="login-username">اسم المستخدم</label>
                  <input
                    id="login-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="أدخل اسم المستخدم"
                    minLength={3}
                    maxLength={20}
                    autoComplete="username"
                    required
                  />

                  <label htmlFor="login-password">كلمة المرور</label>
                  <input
                    id="login-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="أدخل كلمة المرور"
                    autoComplete="current-password"
                    required
                  />

                  <button type="submit" disabled={loading}>
                    {loading ? "يرجى الانتظار..." : "تسجيل الدخول"}
                  </button>
                </form>

                {message && (
                  <p className="auth-message">{message}</p>
                )}
              </section>
            </div>
          )}

          {isSignupOpen && (
            <div
              className="auth-modal-backdrop"
              onClick={closeModals}
              style={backdropStyle}
            >
              <section
                className="auth-card"
                role="dialog"
                aria-modal="true"
                onClick={(event) => event.stopPropagation()}
                style={modalStyle}
              >
                <button
                  type="button"
                  onClick={closeModals}
                  aria-label="إغلاق"
                  style={closeButtonStyle}
                >
                  ×
                </button>

                <h2>إنشاء حساب جديد في Storm World</h2>

                <form onSubmit={handleSignup}>
                  <label htmlFor="signup-username">اسم المستخدم</label>
                  <input
                    id="signup-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="اختر اسم المستخدم"
                    minLength={3}
                    maxLength={20}
                    autoComplete="username"
                    required
                  />

                  <label htmlFor="signup-password">كلمة المرور</label>
                  <input
                    id="signup-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="اختر كلمة المرور"
                    minLength={8}
                    autoComplete="new-password"
                    required
                  />

                  <label htmlFor="confirm-password">
                    تأكيد كلمة المرور
                  </label>
                  <input
                    id="confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) =>
                      setConfirmPassword(e.target.value)
                    }
                    placeholder="أعد كتابة كلمة المرور"
                    minLength={8}
                    autoComplete="new-password"
                    required
                  />

                  <button type="submit" disabled={loading}>
                    {loading ? "يرجى الانتظار..." : "إنشاء حساب"}
                  </button>
                </form>

                {message && (
                  <p className="auth-message">{message}</p>
                )}
              </section>
            </div>
          )}

          <section className="hero">
            <img
              src="/storm-logo.jpg"
              alt="شعار شبكة عالم العاصفة"
              className="hero-logo"
            />

            <p className="tag">مرحباً بك في عالم العاصفة</p>

            <h1>
              نحن لا نتبع المستقبل،
              <br />
              نحن نصنع العاصفة.
            </h1>

            <p className="description">
              منصة اجتماعية وعلمية تفاعلية تجمع محبي العلوم
              والتكنولوجيا والإبداع في عالم رقمي واحد.
            </p>

            <button className="start" onClick={openSignup}>
              انضم إلى عالمنا
            </button>
          </section>

          <section id="vision" className="vision">
            <h2>رؤيتنا</h2>
            <p>
              بناء مجتمع رقمي يتشارك فيه الأعضاء المعرفة،
              ويكتشفون العلوم، ويتعاونون لصناعة أفكار المستقبل.
            </p>
          </section>

          <section className="features">
            <article>
              <span>🔬</span>
              <h3>العالم العلمي</h3>
              <p>اكتشف الفيزياء والعلوم والتكنولوجيا.</p>
            </article>

            <article>
              <span>🌐</span>
              <h3>المجتمع</h3>
              <p>تواصل وتبادل الأفكار مع محبي المعرفة.</p>
            </article>

            <article>
              <span>🚀</span>
              <h3>الابتكار</h3>
              <p>نحوّل الأفكار إلى مشاريع وإبداعات.</p>
            </article>
          </section>

          <footer>
            © 2027 Storm World — شبكة عالم العاصفة
          </footer>
        </>
      ) : (
        <div className="social-app">
          <header className="social-header">
            <h2 className="brand">
              <img
                src="/storm-logo.jpg"
                alt="Storm World"
                className="logo"
              />
              STORM WORLD
            </h2>

            <div className="social-header-user">
              <span>مرحباً، {displayedUsername}</span>
              <button onClick={handleLogout}>تسجيل الخروج</button>
            </div>
          </header>

          <nav className="social-nav">
            <button
              className={activeTab === "home" ? "active" : ""}
              onClick={() => setActiveTab("home")}
            >
              🏠 الرئيسية
            </button>

            <button
              className={activeTab === "community" ? "active" : ""}
              onClick={() => setActiveTab("community")}
            >
              🌐 المجتمع
            </button>

            <button
              className={activeTab === "science" ? "active" : ""}
              onClick={() => setActiveTab("science")}
            >
              🔬 العلوم
            </button>

            <button
              className={activeTab === "innovation" ? "active" : ""}
              onClick={() => setActiveTab("innovation")}
            >
              🚀 الابتكار
            </button>

            <button
              className={activeTab === "profile" ? "active" : ""}
              onClick={() => setActiveTab("profile")}
            >
              👤 حسابي
            </button>
          </nav>

          <section className="social-content">
            {activeTab === "home" ? (
              <>
                <div className="feed-heading">
                  <h1>الصفحة الرئيسية</h1>
                  <p>أهلاً بك في مجتمع Storm World</p>
                </div>

                <form
                  className="create-post"
                  onSubmit={handlePublish}
                >
                  <h3>ماذا تريد أن تشارك اليوم؟</h3>

                  <textarea
                    value={postContent}
                    onChange={(e) => setPostContent(e.target.value)}
                    placeholder="اكتب منشورك هنا..."
                    rows={4}
                    required
                  />

                  <div className="post-form-actions">
                    <label
                      htmlFor="post-file"
                      className="file-label"
                    >
                      📷 صورة أو فيديو
                    </label>

                    <input
                      id="post-file"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm"
                      onChange={(e) =>
                        setPostFile(e.target.files?.[0] || null)
                      }
                    />

                    <button type="submit" disabled={publishing}>
                      {publishing ? "جارٍ النشر..." : "نشر"}
                    </button>
                  </div>

                  {postFile && (
                    <p className="selected-file">
                      الملف المختار: {postFile.name}
                    </p>
                  )}
                </form>

                {message && (
                  <p className="feed-message">{message}</p>
                )}

                <div className="posts-list">
                  {postsLoading ? (
                    <p className="empty-posts">
                      جارٍ تحميل المنشورات...
                    </p>
                  ) : posts.length === 0 ? (
                    <div className="empty-posts">
                      <h3>🌩️ بداية عالم العاصفة</h3>
                      <p>
                        لا توجد منشورات بعد. كن أول من يشارك فكرة
                        مع المجتمع!
                      </p>
                    </div>
                  ) : (
                    posts.map((post) => {
                      const authorName =
                        post.author?.display_name ||
                        post.author?.username ||
                        "عضو العاصفة";

                      const liked = post.likes.some(
                        (like) => like.user_id === user.id
                      );

                      return (
                        <article className="post-card" key={post.id}>
                          <div className="post-author">
                            <div className="post-avatar">🌩️</div>

                            <div>
                              <strong>{authorName}</strong>
                              <small>
                                @{post.author?.username || "member"} ·{" "}
                                {formatDate(post.created_at)}
                              </small>
                            </div>
                          </div>

                          <p className="post-text">{post.content}</p>

                          {post.media_url &&
                            post.media_type === "image" && (
                              <img
                                className="post-media"
                                src={post.media_url}
                                alt="صورة المنشور"
                              />
                            )}

                          {post.media_url &&
                            post.media_type === "video" && (
                              <video
                                className="post-media"
                                src={post.media_url}
                                controls
                              />
                            )}

                          <div className="post-stats">
                            <span>
                              {post.likes.length} إعجاب
                            </span>
                            <span>
                              {post.comments.length} تعليق
                            </span>
                          </div>

                          <div className="post-actions">
                            <button
                              type="button"
                              className={`post-action-btn like-btn ${
                                liked ? "liked" : ""
                              }`}
                              onClick={() => toggleLike(post)}
                            >
                              <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path
                                  d="M7 10v11H3V10h4Zm0 0 5-7c1.5 0 2.5 1.2 2 2.7L13 10h5.5a2 2 0 0 1 2 2.3l-1.5 7A2 2 0 0 1 17 21H7"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                              <span>إعجاب</span>
                            </button>

                            <button
                              type="button"
                              className="post-action-btn comment-btn"
                              onClick={() =>
                                document
                                  .getElementById(`comment-${post.id}`)
                                  ?.focus()
                              }
                            >
                              <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path
                                  d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-5.5a9 9 0 0 1-.9-4A8.5 8.5 0 0 1 12.5 3h.5a8.5 8.5 0 0 1 8 8v.5Z"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                              <span>تعليق</span>
                            </button>

                            <button
                              type="button"
                              className="post-action-btn share-btn"
                              onClick={() => sharePost(post)}
                            >
                              <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path
                                  d="M12 16V3m0 0L7 8m5-5 5 5M5 12v8h14v-8"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                              <span>مشاركة</span>
                            </button>
                          </div>

                          <div className="comments-list">
                            {post.comments.map((comment) => (
                              <div
                                className="comment-item"
                                key={comment.id}
                              >
                                <strong>
                                  {comment.author?.display_name ||
                                    comment.author?.username ||
                                    "عضو"}
                                </strong>
                                <p>{comment.content}</p>
                              </div>
                            ))}
                          </div>

                          <form
                            className="comment-form"
                            onSubmit={(e) => {
                              e.preventDefault();
                              addComment(post.id);
                            }}
                          >
                            <input
                              id={`comment-${post.id}`}
                              type="text"
                              placeholder="اكتب تعليقاً..."
                              value={commentDrafts[post.id] || ""}
                              onChange={(e) =>
                                setCommentDrafts((previous) => ({
                                  ...previous,
                                  [post.id]: e.target.value,
                                }))
                              }
                            />

                            <button type="submit">إرسال</button>
                          </form>
                        </article>
                      );
                    })
                  )}
                </div>
              </>
            ) : activeTab === "profile" ? (
              <section className="profile-card">
                <div className="post-avatar large">🌩️</div>
                <h2>{profile?.display_name || displayedUsername}</h2>
                <p>@{displayedUsername}</p>
                <p>
                  {profile?.bio || "لم تضف نبذة تعريفية بعد."}
                </p>
              </section>
            ) : (
              <section className="coming-soon">
                <h2>
                  {activeTab === "community"
                    ? "🌐 المجتمع"
                    : activeTab === "science"
                    ? "🔬 العلوم"
                    : "🚀 الابتكار"}
                </h2>

                <p>
                  هذا القسم قيد التجهيز. سنضيف وظائفه في المرحلة
                  القادمة.
                </p>

                <button onClick={() => setActiveTab("home")}>
                  العودة إلى الرئيسية
                </button>
              </section>
            )}
          </section>

          <nav className="mobile-social-nav">
            <button onClick={() => setActiveTab("home")}>
              🏠<span>الرئيسية</span>
            </button>

            <button onClick={() => setActiveTab("community")}>
              🌐<span>المجتمع</span>
            </button>

            <button onClick={() => setActiveTab("science")}>
              🔬<span>العلوم</span>
            </button>

            <button onClick={() => setActiveTab("innovation")}>
              🚀<span>الابتكار</span>
            </button>

            <button onClick={() => setActiveTab("profile")}>
              👤<span>حسابي</span>
            </button>
          </nav>
        </div>
      )}
    </main>
  );
}

const backdropStyle = {
  position: "fixed",
  inset: 0,
  zIndex: 1000,
  background: "rgba(0, 0, 0, 0.75)",
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  padding: "20px",
};

const modalStyle = {
  width: "100%",
  maxWidth: "420px",
  position: "relative",
  margin: "auto",
};

const closeButtonStyle = {
  position: "absolute",
  top: "12px",
  right: "12px",
  width: "40px",
  height: "40px",
  padding: "0",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  background: "#20d99a",
  color: "#041b13",
  border: "none",
  borderRadius: "9px",
  fontSize: "25px",
  cursor: "pointer",
};

const loginButtonStyle = {
  background: "#20d99a",
  color: "#041b13",
  border: "1px solid #20d99a",
  borderRadius: "8px",
  padding: "10px 18px",
  minWidth: "120px",
  width: "auto",
  fontWeight: "bold",
  cursor: "pointer",
};

createRoot(document.getElementById("root")).render(<App />);
