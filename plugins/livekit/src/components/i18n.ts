'use client'
import { useContext, useEffect, useState } from 'react'
import { LiveKitUIContext } from './uiContext'

export type LiveKitLocale = 'en' | 'ar'

export const LIVEKIT_STRINGS = {
  en: {
    send: 'Send',
    sendMessage: 'Send a message…',
    chat: 'Chat',
    people: 'People',
    liveChat: 'Live Chat',
    hideChat: 'Hide Chat',
    audioRoom: 'Audio Room',
    readyToJoin: 'Ready to join?',
    enterName: 'Enter your display name before joining',
    yourName: 'Your name',
    joinRoom: 'Join Room',
    deviceSettings: 'Device Settings',
    microphone: 'Microphone',
    camera: 'Camera',
    speaker: 'Speaker',
    done: 'Done',
    close: 'Close',
    mute: 'Mute',
    unmute: 'Unmute',
    stopVideo: 'Stop Video',
    startVideo: 'Start Video',
    shareScreen: 'Share Screen',
    stopShare: 'Stop Share',
    leave: 'Leave',
    videoCall: 'Video Call',
    voiceCall: 'Voice Call',
    incomingVideoCall: 'Incoming video call…',
    incomingVoiceCall: 'Incoming voice call…',
    calling: 'Calling…',
    callingVideo: 'Calling (video)…',
    accept: 'Accept',
    decline: 'Decline',
    cancel: 'Cancel',
    onACallWith: 'On a call with',
    waitingForStream: 'Waiting for stream to start…',
    record: 'Record',
    stopRecording: 'Stop Recording',
    sendSuperChat: 'Send Super Chat',
    addMessage: 'Add a message (optional)…',
    sending: 'Sending…',
    raiseHand: 'Raise Hand',
    lowerHand: 'Lower Hand',
    you: 'You',
    waitingRoom: 'Waiting Room',
    admit: 'Admit',
    admitAll: 'Admit All',
    polls: 'Polls',
    qna: 'Q&A',
    breakoutRooms: 'Breakout Rooms',
    subtitles: 'Subtitles',
    virtualBackground: 'Virtual Background',
    live: 'LIVE',
    settings: 'Settings',
    enableAudio: 'Enable Audio',
    connecting: 'Connecting to room…',
    reconnecting: 'Reconnecting…',
    disconnected: 'Disconnected from room',
    httpsRequired: 'Camera and microphone require HTTPS on mobile browsers.',
    mediaPermissionDenied: 'Permission denied. Allow camera/microphone access in browser settings.',
    roomNotConnected: 'Still connecting to the room — please wait a moment and try again.',
    joinRequestDeclined: 'Entry Declined',
    joinRequestDeclinedMsg: 'The host declined your request to join this room.',
    host: 'Host',
    muted: 'Muted',
    muteParticipant: 'Mute participant',
    remove: 'Remove',
    expandTile: 'Expand',
    restoreLayout: 'Restore grid',
    reactions: 'Reactions',
    reactWith: 'React with',
    roomEndedTitle: 'Meeting Ended',
    roomEndedMsg: 'The host has ended this room for all participants.',
    returnHome: 'Back to Hub',
    endForAll: 'End for All',
    leaveOnly: 'Leave Only',
    youLeftTitle: 'You left the room',
    youLeftHostMsg: 'The room is still live for other participants. You can rejoin anytime.',
    youLeftParticipantMsg: 'You have disconnected from this room.',
    rejoinRoom: 'Rejoin Room',
    sharingScreen: 'is sharing screen',
    youAreSharingScreen: 'You are sharing your screen',
    connectingScreenShare: 'Connecting to shared screen…',
    hidePreview: 'Hide preview',
    showPreview: 'Show preview',
    screenSharePreviewHidden: 'Screen preview hidden to avoid mirror effect.',
    screenShareStoppedInBackground:
      'Screen sharing stopped when you left the browser. Tap Share Screen to share again (mobile browsers restrict background screen capture).',
    handRaised: 'Hand raised',
    raisedHands: 'Raised hands',
    lowerParticipantHand: 'Lower hand',
    recording: 'Recording',
    recordingActive: 'Recording in progress',
    recordingSaved: 'Recording saved to your device',
    recordingUnsupported: 'Local recording is not supported in this browser.',
    downloadRecording: 'Download',
    viewers: 'viewers',
    moreReactions: 'More reactions',
    broadcastChat: 'Live chat',
  },
  ar: {
    send: 'إرسال',
    sendMessage: 'أرسل رسالة…',
    chat: 'الدردشة',
    people: 'المشاركون',
    liveChat: 'الدردشة المباشرة',
    hideChat: 'إخفاء الدردشة',
    audioRoom: 'غرفة صوتية',
    readyToJoin: 'هل أنت مستعد للانضمام؟',
    enterName: 'أدخل اسمك الظاهر قبل الانضمام',
    yourName: 'اسمك',
    joinRoom: 'انضمام إلى الغرفة',
    deviceSettings: 'إعدادات الأجهزة',
    microphone: 'الميكروفون',
    camera: 'الكاميرا',
    speaker: 'مكبر الصوت',
    done: 'تم',
    close: 'إغلاق',
    mute: 'كتم الصوت',
    unmute: 'إلغاء الكتم',
    stopVideo: 'إيقاف الفيديو',
    startVideo: 'تشغيل الفيديو',
    shareScreen: 'مشاركة الشاشة',
    stopShare: 'إيقاف المشاركة',
    leave: 'مغادرة',
    videoCall: 'مكالمة فيديو',
    voiceCall: 'مكالمة صوتية',
    incomingVideoCall: 'مكالمة فيديو واردة…',
    incomingVoiceCall: 'مكالمة صوتية واردة…',
    calling: 'جارٍ الاتصال…',
    callingVideo: 'جارٍ الاتصال بالفيديو…',
    accept: 'قبول',
    decline: 'رفض',
    cancel: 'إلغاء',
    onACallWith: 'في مكالمة مع',
    waitingForStream: 'في انتظار بدء البث…',
    record: 'تسجيل',
    stopRecording: 'إيقاف التسجيل',
    sendSuperChat: 'إرسال رسالة دعم',
    addMessage: 'أضف رسالة (اختياري)…',
    sending: 'جارٍ الإرسال…',
    raiseHand: 'رفع اليد',
    lowerHand: 'خفض اليد',
    you: 'أنت',
    waitingRoom: 'غرفة الانتظار',
    admit: 'قبول الدخول',
    admitAll: 'قبول الجميع',
    polls: 'استطلاعات الرأي',
    qna: 'الأسئلة والأجوبة',
    breakoutRooms: 'الغرف الفرعية',
    subtitles: 'الترجمة الفورية',
    virtualBackground: 'خلفية افتراضية',
    live: 'مباشر',
    settings: 'الإعدادات',
    enableAudio: 'تفعيل الصوت',
    connecting: 'جارٍ الاتصال بالغرفة…',
    reconnecting: 'جارٍ إعادة الاتصال…',
    disconnected: 'تم قطع الاتصال بالغرفة',
    httpsRequired: 'يتطلب تشغيل الكاميرا والميكروفون اتصال HTTPS في متصفحات الجوال.',
    mediaPermissionDenied: 'تم رفض الإذن. اسمح بالوصول إلى الكاميرا/الميكروفون من إعدادات المتصفح.',
    roomNotConnected: 'جارٍ الاتصال بالغرفة — يرجى الانتظار لحظة ثم المحاولة مجدداً.',
    joinRequestDeclined: 'تم رفض طلب الدخول',
    joinRequestDeclinedMsg: 'رفض المضيف طلبك للانضمام إلى هذه الغرفة.',
    host: 'المضيف',
    muted: 'مكتوم',
    muteParticipant: 'كتم المشارك',
    remove: 'إزالة',
    expandTile: 'تكبير',
    restoreLayout: 'استعادة الشبكة',
    reactions: 'تفاعلات',
    reactWith: 'تفاعل بـ',
    roomEndedTitle: 'انتهى الاجتماع',
    roomEndedMsg: 'أنهى المضيف هذه الغرفة لجميع المشاركين.',
    returnHome: 'العودة للرئيسية',
    endForAll: 'إنهاء للجميع',
    leaveOnly: 'مغادرة فقط',
    youLeftTitle: 'لقد غادرت الغرفة',
    youLeftHostMsg: 'لا تزال الغرفة مباشرة للمشاركين الآخرين. يمكنك إعادة الانضمام في أي وقت.',
    youLeftParticipantMsg: 'تم قطع اتصالك بهذه الغرفة.',
    rejoinRoom: 'إعادة الانضمام',
    sharingScreen: 'يشارك الشاشة',
    youAreSharingScreen: 'أنت تشارك شاشتك',
    connectingScreenShare: 'جارٍ الاتصال بالشاشة المشاركة…',
    hidePreview: 'إخفاء المعاينة',
    showPreview: 'إظهار المعاينة',
    screenSharePreviewHidden: 'تم إخفاء معاينة الشاشة لتجنب تكرار الصورة.',
    screenShareStoppedInBackground:
      'توقفت مشاركة الشاشة عند مغادرة المتصفح. اضغط على مشاركة الشاشة للمشاركة مجدداً (متصفحات الجوال تقيد التقاط الشاشة في الخلفية).',
    handRaised: 'يد مرفوعة',
    raisedHands: 'الأيدي المرفوعة',
    lowerParticipantHand: 'خفض اليد',
    recording: 'جارٍ التسجيل',
    recordingActive: 'التسجيل قيد التشغيل',
    recordingSaved: 'تم حفظ التسجيل على جهازك',
    recordingUnsupported: 'التسجيل المحلي غير مدعوم في هذا المتصفح.',
    downloadRecording: 'تنزيل',
    viewers: 'مشاهد',
    moreReactions: 'المزيد من التفاعلات',
    broadcastChat: 'الدردشة المباشرة',
  },
} as const

export type LiveKitStrings = { [K in keyof (typeof LIVEKIT_STRINGS)['en']]: string }

/**
 * SSR-safe locale hook for LiveKit UI components.
 * Uses `explicitLocale` when passed; otherwise detects `<html lang="ar">` or
 * `<html dir="rtl">` inside `useEffect` (defaulting to `'en'` during SSR to
 * prevent hydration mismatches).
 */
export function useLiveKitLocale(
  explicitLocale?: LiveKitLocale,
  stringsOverride?: Partial<LiveKitStrings>,
  dirOverride?: 'ltr' | 'rtl',
): {
  locale: LiveKitLocale
  dir: 'ltr' | 'rtl'
  t: LiveKitStrings
} {
  const uiCtx = useContext(LiveKitUIContext)
  const effectiveExplicit = explicitLocale ?? uiCtx.locale
  const [detected, setDetected] = useState<LiveKitLocale>(effectiveExplicit ?? 'en')

  useEffect(() => {
    if (effectiveExplicit) {
      setDetected(effectiveExplicit)
      return
    }
    if (typeof document === 'undefined') return
    const html = document.documentElement
    const isRtl =
      html.getAttribute('lang')?.toLowerCase().startsWith('ar') ||
      html.getAttribute('dir')?.toLowerCase() === 'rtl'
    setDetected(isRtl ? 'ar' : 'en')
  }, [effectiveExplicit])

  const locale: LiveKitLocale = effectiveExplicit ?? detected
  const baseStrings = LIVEKIT_STRINGS[locale]
  const t = {
    ...baseStrings,
    ...(uiCtx.strings as Partial<LiveKitStrings> | undefined),
    ...(stringsOverride ?? {}),
  } as LiveKitStrings

  return {
    locale,
    dir: dirOverride ?? uiCtx.dir ?? (locale === 'ar' ? 'rtl' : 'ltr'),
    t,
  }
}
