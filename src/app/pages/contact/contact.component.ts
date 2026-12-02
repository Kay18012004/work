import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  deleteDoc,
  doc,
  setDoc,
  updateDoc,
  increment,
  onSnapshot,
  query,
  orderBy,
  Unsubscribe,
} from 'firebase/firestore';

export interface ReplyTarget {
  id: string;
  name: string;
  message: string;
}

export type ChatMediaType = 'text' | 'sticker' | 'gif';

export interface StickerItem {
  id: string;
  label: string;
  glyph: string;
  bgClass: string;
}

export interface GifItem {
  id: string;
  title: string;
  url: string;
}

export interface VisitorComment {
  id?: string;
  name: string;
  role?: string;
  message: string;
  createdAt: string;
  timestamp: number;
  authorUid: string | null;
  authorEmail?: string | null;
  authorPhoto?: string | null;
  likes?: number;
  isDev?: boolean;
  replyTo?: ReplyTarget | null;
  mediaType?: ChatMediaType;
  mediaUrl?: string | null;
}

const firebaseConfig = {
  apiKey: 'AIzaSyDCxk9iHs6XQzHNI_83v656r1wWywmiLYM',
  authDomain: 'work-10d94.firebaseapp.com',
  projectId: 'work-10d94',
  storageBucket: 'work-10d94.firebasestorage.app',
  messagingSenderId: '1046668956937',
  appId: '1:1046668956937:web:813db6b03b4628f6caafd8',
  measurementId: 'G-LHLGBMC8MT',
};

// ใส่ API Key ของคุณจาก developers.giphy.com
const GIPHY_API_KEY = 'YOUR_GIPHY_API_KEY';

const LIKED_COMMENTS_KEY = 'guestbook_liked_comments_v1';
const LIKED_CHATS_KEY = 'guestbook_liked_chats_v1';
const ADMIN_EMAIL = 'ka0634650473@gmail.com';

const EMOJI_LIST: string[] = [
  '😀', '😂', '🤣', '😍', '🥰', '😎', '🤩', '🥳',
  '👍', '👏', '🙌', '🔥', '💯', '❤️', '💖', '✨',
  '🚀', '💻', '⚡', '🎉', '🙏', '🤝', '🫡', '😅',
];

const STICKER_LIST: StickerItem[] = [
  { id: 'stk-hi', label: 'ทักทาย', glyph: '👋', bgClass: 'from-amber-100 to-yellow-200 dark:from-amber-900/50 dark:to-yellow-800/40' },
  { id: 'stk-love', label: 'เลิฟเลย', glyph: '🫶', bgClass: 'from-rose-100 to-pink-200 dark:from-rose-900/50 dark:to-pink-800/40' },
  { id: 'stk-fire', label: 'สุดจัด', glyph: '🔥', bgClass: 'from-orange-100 to-red-200 dark:from-orange-900/50 dark:to-red-800/40' },
  { id: 'stk-cool', label: 'เท่จัด', glyph: '😎', bgClass: 'from-sky-100 to-indigo-200 dark:from-sky-900/50 dark:to-indigo-800/40' },
  { id: 'stk-party', label: 'ฉลอง', glyph: '🥳', bgClass: 'from-lime-100 to-emerald-200 dark:from-lime-900/50 dark:to-emerald-800/40' },
  { id: 'stk-code', label: 'โค้ดลื่น', glyph: '💻', bgClass: 'from-zinc-100 to-slate-200 dark:from-zinc-800 dark:to-zinc-700' },
  { id: 'stk-rocket', label: 'พุ่งเลย', glyph: '🚀', bgClass: 'from-violet-100 to-purple-200 dark:from-violet-900/50 dark:to-purple-800/40' },
  { id: 'stk-thanks', label: 'ขอบคุณครับ', glyph: '🙏', bgClass: 'from-teal-100 to-cyan-200 dark:from-teal-900/50 dark:to-cyan-800/40' },
];

const FALLBACK_GIFS: GifItem[] = [
  {
    id: 'gif-wave',
    title: 'Hello Wave',
    url: 'https://media.giphy.com/media/hvRJCLFzcasrR4ia7z/giphy.gif',
  },
  {
    id: 'gif-clap',
    title: 'Applause',
    url: 'https://media.giphy.com/media/3o7abKhOpu0NwenH3O/giphy.gif',
  },
  {
    id: 'gif-cat-typing',
    title: 'Coding Cat',
    url: 'https://media.giphy.com/media/JIX9t2j0ZTN9S/giphy.gif',
  },
];

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './contact.component.html',
  styles: [
    `
      .card-in {
        animation: card-in 0.35s ease-out both;
      }
      .chat-drawer-in {
        animation: chat-drawer-in 0.25s cubic-bezier(0.16, 1, 0.3, 1) both;
      }
      .heart-pop {
        animation: heart-pop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
      }
      .heart-ring {
        animation: heart-ring 0.6s ease-out forwards;
      }
      @keyframes card-in {
        from {
          opacity: 0;
          transform: translateY(10px) scale(0.98);
        }
        to {
          opacity: 1;
          transform: none;
        }
      }
      @keyframes chat-drawer-in {
        from {
          opacity: 0;
          transform: translateY(16px) scale(0.96);
        }
        to {
          opacity: 1;
          transform: none;
        }
      }
      @keyframes heart-pop {
        0% {
          transform: scale(1);
        }
        40% {
          transform: scale(1.5);
        }
        100% {
          transform: scale(1);
        }
      }
      @keyframes heart-ring {
        0% {
          opacity: 0.7;
          transform: scale(0.6);
        }
        100% {
          opacity: 0;
          transform: scale(2.2);
        }
      }
    `,
  ],
})
export class ContactComponent implements OnInit, OnDestroy {
  @ViewChild('chatScrollBox') chatScrollBox?: ElementRef<HTMLDivElement>;

  private app = initializeApp(firebaseConfig);
  private auth = getAuth(this.app);
  private db = getFirestore(this.app);
  private commentsRef = collection(this.db, 'comments');
  private chatsRef = collection(this.db, 'chat_messages');
  private cdr = inject(ChangeDetectorRef);
  private unsubscribeComments?: Unsubscribe;
  private unsubscribeChats?: Unsubscribe;
  private unsubscribeAuth?: Unsubscribe;
  private gifSearchTimer?: ReturnType<typeof setTimeout>;

  readonly maxMessageLength = 500;
  readonly emojis = EMOJI_LIST;
  readonly stickers = STICKER_LIST;

  currentUser: User | null = null;
  copied = false;
  isAuthLoading = false;
  poppingId: string | null = null;
  likedCommentIds = new Set<string>(this.loadLikedIds(LIKED_COMMENTS_KEY));
  likedChatIds = new Set<string>(this.loadLikedIds(LIKED_CHATS_KEY));
  brokenAvatars = new Set<string>();
  brokenGifs = new Set<string>();

  // สถานะค้นหา GIF ผ่าน Giphy API
  gifs: GifItem[] = FALLBACK_GIFS;
  gifSearchQuery = '';
  isGifLoading = false;
  gifErrorMessage = '';

  // สถานะสำหรับหน้าต่างแชท
  isChatOpen = false;
  chatName = '';
  chatMessage = '';
  replyingTo: ReplyTarget | null = null;
  pickerTab: 'none' | 'emoji' | 'sticker' | 'gif' = 'none';
  chatMessages: VisitorComment[] = [];

  // สถานะสำหรับข้อความสมุดเยี่ยมชมบนหน้า Contact
  visitorName = '';
  visitorRole = '';
  visitorMessage = '';
  comments: VisitorComment[] = [];

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.pickerTab !== 'none') {
      this.pickerTab = 'none';
      this.cdr.detectChanges();
      return;
    }
    if (this.isChatOpen) {
      this.closeChat();
    }
  }

  ngOnInit(): void {
    this.unsubscribeAuth = onAuthStateChanged(this.auth, (user) => {
      this.currentUser = user;
      if (user?.displayName) {
        if (!this.visitorName.trim()) this.visitorName = user.displayName;
        if (!this.chatName.trim()) this.chatName = user.displayName;
      }
      this.cdr.detectChanges();
    });

    const commentsQuery = query(this.commentsRef, orderBy('timestamp', 'desc'));
    this.unsubscribeComments = onSnapshot(commentsQuery, (snapshot) => {
      this.comments = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<VisitorComment, 'id'>),
      }));
      this.cdr.detectChanges();
    });

    const chatsQuery = query(this.chatsRef, orderBy('timestamp', 'asc'));
    this.unsubscribeChats = onSnapshot(chatsQuery, (snapshot) => {
      this.chatMessages = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<VisitorComment, 'id'>),
      }));
      this.cdr.detectChanges();
    });
  }

  ngOnDestroy(): void {
    this.unsubscribeComments?.();
    this.unsubscribeChats?.();
    this.unsubscribeAuth?.();
    if (this.gifSearchTimer) {
      clearTimeout(this.gifSearchTimer);
    }
  }

  trackById(_: number, item: VisitorComment): string | undefined {
    return item.id;
  }

  get isAdmin(): boolean {
    return Boolean(
      this.currentUser?.email &&
        this.currentUser.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()
    );
  }

  isDevComment(item: VisitorComment): boolean {
    return Boolean(
      item.isDev ||
        (item.authorEmail &&
          item.authorEmail.toLowerCase() === ADMIN_EMAIL.toLowerCase())
    );
  }

  isMine(item: VisitorComment): boolean {
    return Boolean(this.currentUser && item.authorUid && item.authorUid === this.currentUser.uid);
  }

  canDelete(item: VisitorComment): boolean {
    return Boolean(item.id && (this.isAdmin || this.isMine(item)));
  }

  hasAvatar(item: VisitorComment): boolean {
    const key = item.id || item.authorUid || item.name;
    return Boolean(item.authorPhoto) && !this.brokenAvatars.has(key);
  }

  onAvatarError(item: VisitorComment): void {
    const key = item.id || item.authorUid || item.name;
    this.brokenAvatars.add(key);
    this.cdr.detectChanges();
  }

  hasGif(item: VisitorComment): boolean {
    const key = item.id || item.mediaUrl || '';
    return item.mediaType === 'gif' && Boolean(item.mediaUrl) && !this.brokenGifs.has(key);
  }

  onGifError(item: VisitorComment): void {
    const key = item.id || item.mediaUrl || '';
    this.brokenGifs.add(key);
    this.cdr.detectChanges();
  }

  togglePicker(tab: 'emoji' | 'sticker' | 'gif'): void {
    const nextTab = this.pickerTab === tab ? 'none' : tab;
    this.pickerTab = nextTab;
    if (nextTab === 'gif' && this.gifs.length <= FALLBACK_GIFS.length) {
      void this.fetchGiphyGifs(this.gifSearchQuery);
    }
    this.cdr.detectChanges();
  }

  onGifSearchChange(value: string): void {
    this.gifSearchQuery = value;
    if (this.gifSearchTimer) {
      clearTimeout(this.gifSearchTimer);
    }
    this.gifSearchTimer = setTimeout(() => {
      void this.fetchGiphyGifs(value);
    }, 350);
  }

  async fetchGiphyGifs(searchText: string): Promise<void> {
    if (!GIPHY_API_KEY || GIPHY_API_KEY === 'YOUR_GIPHY_API_KEY') {
      this.gifs = FALLBACK_GIFS;
      this.gifErrorMessage = 'ยังไม่ได้ใส่ GIPHY_API_KEY (กำลังแสดง GIF ตัวอย่าง)';
      this.cdr.detectChanges();
      return;
    }

    this.isGifLoading = true;
    this.gifErrorMessage = '';
    this.cdr.detectChanges();

    try {
      const trimmed = searchText.trim();
      const endpoint = trimmed
        ? `https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(GIPHY_API_KEY)}&q=${encodeURIComponent(trimmed)}&limit=12&rating=pg-13`
        : `https://api.giphy.com/v1/gifs/trending?api_key=${encodeURIComponent(GIPHY_API_KEY)}&limit=12&rating=pg-13`;

      const res = await fetch(endpoint);
      if (!res.ok) {
        throw new Error(`Giphy HTTP ${res.status}`);
      }
      const json = await res.json();
      const items: GifItem[] = Array.isArray(json?.data)
        ? json.data
            .map((g: { id?: string; title?: string; images?: { fixed_height?: { url?: string }; original?: { url?: string } } }) => {
              const url = g.images?.fixed_height?.url || g.images?.original?.url || '';
              return url
                ? {
                    id: String(g.id || url),
                    title: String(g.title || 'GIF'),
                    url,
                  }
                : null;
            })
            .filter((x: GifItem | null): x is GifItem => Boolean(x))
        : [];

      this.gifs = items.length > 0 ? items : FALLBACK_GIFS;
      if (items.length === 0) {
        this.gifErrorMessage = 'ไม่พบ GIF ที่ค้นหา';
      }
    } catch (err) {
      console.error('Giphy fetch failed:', err);
      this.gifs = FALLBACK_GIFS;
      this.gifErrorMessage = 'โหลด GIF จาก Giphy ไม่สำเร็จ';
    } finally {
      this.isGifLoading = false;
      this.cdr.detectChanges();
    }
  }

  insertEmoji(emoji: string): void {
    if (this.chatMessage.length + emoji.length <= this.maxMessageLength) {
      this.chatMessage += emoji;
      this.cdr.detectChanges();
    }
  }

  insertVisitorEmoji(emoji: string): void {
    if (this.visitorMessage.length + emoji.length <= this.maxMessageLength) {
      this.visitorMessage += emoji;
      this.cdr.detectChanges();
    }
  }

  sendSticker(sticker: StickerItem): void {
    this.sendToChatCollection({
      message: sticker.glyph,
      mediaType: 'sticker',
      mediaUrl: null,
    });
    this.pickerTab = 'none';
  }

  sendGif(gif: GifItem): void {
    const caption = this.chatMessage.trim() || gif.title;
    this.sendToChatCollection({
      message: caption,
      mediaType: 'gif',
      mediaUrl: gif.url,
    });
    this.chatMessage = '';
    this.pickerTab = 'none';
  }

  formatChatTime(item: VisitorComment): string {
    if (!item.timestamp) return item.createdAt;
    return new Date(item.timestamp).toLocaleString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  openChat(): void {
    this.isChatOpen = true;
    this.cdr.detectChanges();
    this.scrollChatToBottom();
  }

  closeChat(): void {
    this.isChatOpen = false;
    this.replyingTo = null;
    this.pickerTab = 'none';
    this.cdr.detectChanges();
  }

  startReply(item: VisitorComment): void {
    if (!item.id) return;
    this.replyingTo = {
      id: item.id,
      name: item.name,
      message: item.message.length > 70 ? item.message.slice(0, 70) + '...' : item.message,
    };
    this.cdr.detectChanges();
  }

  cancelReply(): void {
    this.replyingTo = null;
    this.cdr.detectChanges();
  }

  private scrollChatToBottom(): void {
    setTimeout(() => {
      const el = this.chatScrollBox?.nativeElement;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    }, 60);
  }

  likeCount(item: VisitorComment): number {
    return item.likes ?? 0;
  }

  get totalLikes(): number {
    return this.comments.reduce((sum, c) => sum + this.likeCount(c), 0);
  }

  isLikedComment(item: VisitorComment): boolean {
    return Boolean(item.id && this.likedCommentIds.has(item.id));
  }

  isLikedChat(item: VisitorComment): boolean {
    return Boolean(item.id && this.likedChatIds.has(item.id));
  }

  sendCommentHeart(item: VisitorComment): void {
    this.toggleHeartOnCollection('comments', this.likedCommentIds, LIKED_COMMENTS_KEY, item, (nextList) => {
      this.comments = nextList;
    });
  }

  sendChatHeart(item: VisitorComment): void {
    this.toggleHeartOnCollection('chat_messages', this.likedChatIds, LIKED_CHATS_KEY, item, (nextList) => {
      this.chatMessages = nextList;
    });
  }

  private toggleHeartOnCollection(
    collectionName: 'comments' | 'chat_messages',
    likedSet: Set<string>,
    storageKey: string,
    item: VisitorComment,
    applyList: (next: VisitorComment[]) => void
  ): void {
    const id = item.id;
    if (!id) return;

    const currentList = collectionName === 'comments' ? this.comments : this.chatMessages;
    const wasLiked = likedSet.has(id);
    const prevLikes = this.likeCount(item);
    const nextLikes = wasLiked ? Math.max(0, prevLikes - 1) : prevLikes + 1;
    const delta = wasLiked ? -1 : 1;

    if (wasLiked) {
      likedSet.delete(id);
    } else {
      likedSet.add(id);
      this.poppingId = id;
      setTimeout(() => {
        if (this.poppingId === id) {
          this.poppingId = null;
          this.cdr.detectChanges();
        }
      }, 650);
    }
    this.saveLikedIds(storageKey, likedSet);
    applyList(currentList.map((c) => (c.id === id ? { ...c, likes: nextLikes } : c)));
    this.cdr.detectChanges();

    updateDoc(doc(this.db, collectionName, id), {
      likes: increment(delta),
    }).catch((err) => {
      console.error('Toggle heart failed:', err);
      if (wasLiked) {
        likedSet.add(id);
      } else {
        likedSet.delete(id);
      }
      this.saveLikedIds(storageKey, likedSet);
      applyList(currentList.map((c) => (c.id === id ? { ...c, likes: prevLikes } : c)));
      this.cdr.detectChanges();
      window.alert('อัปเดตการกดใจไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    });
  }

  private loadLikedIds(storageKey: string): string[] {
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  }

  private saveLikedIds(storageKey: string, likedSet: Set<string>): void {
    try {
      localStorage.setItem(storageKey, JSON.stringify([...likedSet]));
    } catch {
      // ข้ามหากเบราว์เซอร์ไม่อนุญาตให้ใช้ localStorage
    }
  }

  async loginWithGoogle(): Promise<void> {
    if (this.isAuthLoading) return;
    this.isAuthLoading = true;
    this.cdr.detectChanges();
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(this.auth, provider);
    } catch (err) {
      console.error('Google sign-in failed:', err);
      window.alert('ล็อกอิน Google ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    } finally {
      this.isAuthLoading = false;
      this.cdr.detectChanges();
    }
  }

  async logoutGoogle(): Promise<void> {
    if (this.isAuthLoading) return;
    this.isAuthLoading = true;
    this.cdr.detectChanges();
    try {
      await signOut(this.auth);
    } catch (err) {
      console.error('Sign-out failed:', err);
    } finally {
      this.isAuthLoading = false;
      this.cdr.detectChanges();
    }
  }

  private sendToChatCollection(payload: {
    message: string;
    mediaType?: ChatMediaType;
    mediaUrl?: string | null;
    onErrorRollback?: () => void;
  }): void {
    const senderName = (this.currentUser?.displayName || this.chatName).trim();
    const message = payload.message.trim();
    if (!senderName || !message) return;

    const replySnapshot = this.replyingTo ? { ...this.replyingTo } : null;
    const isAdminUser = this.isAdmin;
    const uid = this.currentUser?.uid ?? null;
    const email = this.currentUser?.email ?? null;
    const photo = this.currentUser?.photoURL ?? null;
    const now = Date.now();
    const formattedDate = new Date(now).toLocaleDateString('th-TH', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    const docRef = doc(this.chatsRef);
    const data: Omit<VisitorComment, 'id'> = {
      name: senderName,
      role: isAdminUser ? 'DEV' : 'ผู้แชท',
      message,
      createdAt: formattedDate,
      timestamp: now,
      authorUid: uid,
      authorEmail: email,
      authorPhoto: photo,
      likes: 0,
      isDev: isAdminUser,
      replyTo: replySnapshot,
      mediaType: payload.mediaType ?? 'text',
      mediaUrl: payload.mediaUrl ?? null,
    };

    this.chatMessages = [...this.chatMessages, { id: docRef.id, ...data }];
    this.replyingTo = null;
    this.cdr.detectChanges();
    this.scrollChatToBottom();

    setDoc(docRef, data).catch((err) => {
      console.error('Send chat message failed:', err);
      this.chatMessages = this.chatMessages.filter((c) => c.id !== docRef.id);
      this.replyingTo = replySnapshot;
      payload.onErrorRollback?.();
      this.cdr.detectChanges();
      window.alert('ส่งข้อความแชทไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    });
  }

  sendChatComment(): void {
    const rawName = (this.currentUser?.displayName || this.chatName).trim();
    const message = this.chatMessage.trim();
    if (!rawName || !message) return;

    const previousMessage = this.chatMessage;
    this.chatMessage = '';
    this.pickerTab = 'none';

    this.sendToChatCollection({
      message,
      mediaType: 'text',
      onErrorRollback: () => {
        if (!this.chatMessage.trim()) {
          this.chatMessage = previousMessage;
        }
      },
    });
  }

  addComment(): void {
    const name = this.visitorName.trim();
    const message = this.visitorMessage.trim();
    if (!name || !message) return;

    const previousName = this.visitorName;
    const previousRole = this.visitorRole;
    const previousMessage = this.visitorMessage;
    const defaultName = this.currentUser?.displayName || '';
    const isAdminUser = this.isAdmin;
    const uid = this.currentUser?.uid ?? null;
    const email = this.currentUser?.email ?? null;
    const photo = this.currentUser?.photoURL ?? null;
    const role = previousRole.trim() || (isAdminUser ? 'DEV' : 'ผู้เยี่ยมชม');
    const now = Date.now();
    const formattedDate = new Date(now).toLocaleDateString('th-TH', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    const docRef = doc(this.commentsRef);
    const data: Omit<VisitorComment, 'id'> = {
      name,
      role,
      message,
      createdAt: formattedDate,
      timestamp: now,
      authorUid: uid,
      authorEmail: email,
      authorPhoto: photo,
      likes: 0,
      isDev: isAdminUser,
      replyTo: null,
      mediaType: 'text',
      mediaUrl: null,
    };

    this.comments = [{ id: docRef.id, ...data }, ...this.comments];
    this.visitorName = defaultName;
    this.visitorRole = '';
    this.visitorMessage = '';
    this.cdr.detectChanges();

    setDoc(docRef, data).catch((err) => {
      console.error('Add comment failed:', err);
      this.comments = this.comments.filter((c) => c.id !== docRef.id);
      if (!this.visitorName.trim()) this.visitorName = previousName;
      if (!this.visitorRole.trim()) this.visitorRole = previousRole;
      if (!this.visitorMessage.trim()) this.visitorMessage = previousMessage;
      this.cdr.detectChanges();
      window.alert('ส่งข้อความไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    });
  }

  deleteComment(id?: string): void {
    if (!id) return;
    const target = this.comments.find((c) => c.id === id);
    if (!target || !this.canDelete(target)) return;

    const backup = this.comments;
    this.comments = this.comments.filter((c) => c.id !== id);
    this.cdr.detectChanges();

    deleteDoc(doc(this.db, 'comments', id)).catch((err) => {
      console.error('Delete comment failed:', err);
      this.comments = backup;
      this.cdr.detectChanges();
      window.alert('ลบข้อความไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    });
  }

  deleteChatMessage(id?: string): void {
    if (!id) return;
    const target = this.chatMessages.find((c) => c.id === id);
    if (!target || !this.canDelete(target)) return;

    const backup = this.chatMessages;
    this.chatMessages = this.chatMessages.filter((c) => c.id !== id);
    this.cdr.detectChanges();

    deleteDoc(doc(this.db, 'chat_messages', id)).catch((err) => {
      console.error('Delete chat message failed:', err);
      this.chatMessages = backup;
      this.cdr.detectChanges();
      window.alert('ลบข้อความแชทไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    });
  }

  copyEmail(email: string): void {
    navigator.clipboard?.writeText(email);
    this.copied = true;
    setTimeout(() => (this.copied = false), 2000);
  }
}