export const authLocales = {
  labelAuthSetting: {
    en: 'Auth Setting',
    ar: 'إعدادات المصادقة',
  },
  labelEnableRegistration: {
    en: 'Enable Registration',
    ar: 'تمكين التسجيل',
  },
  descriptionEnableRegistration: {
    en: 'Allow users to register themselves',
    ar: 'السماح للمستخدمين بالتسجيل بأنفسهم',
  },
  labelEnableMagicLink: {
    en: 'Enable Magic Link Login',
    ar: 'تمكين تسجيل الدخول بالرابط السحري',
  },
  descriptionEnableMagicLink: {
    en: 'Allow users to log in using a magic link sent to their email',
    ar: 'السماح للمستخدمين بتسجيل الدخول باستخدام رابط سحري يُرسل إلى بريدهم الإلكتروني',
  },
  labelEnableMagicLinkSignUp: {
    en: 'Enable Magic Link Sign Up',
    ar: 'تمكين إنشاء حساب بالرابط السحري',
  },
  descriptionEnableMagicLinkSignUp: {
    en: 'Allow new users to create an account and register using a magic link. Requires Magic Link Login to be enabled.',
    ar: 'السماح للمستخدمين الجدد بإنشاء حساب وتسجيل الدخول برابط سحري. يتطلب تمكين تسجيل الدخول بالرابط السحري.',
  },
  labelEnablePhoneNumberAuth: {
    en: 'Enable Phone Number Auth',
    ar: 'تمكين المصادقة برقم الهاتف',
  },
  descriptionEnablePhoneNumberAuth: {
    en: 'Allow users to register and log in using their phone numbers',
    ar: 'السماح للمستخدمين بالتسجيل وتسجيل الدخول باستخدام أرقام هواتفهم',
  },
  labelRequireEmailVerification: {
    en: 'Require Email Verification',
    ar: 'تتطلب التحقق من البريد الإلكتروني',
  },
  descriptionRequireEmailVerification: {
    en: 'Require users to verify their email address before logging in',
    ar: 'اشتراط تحقق المستخدمين من بريدهم الإلكتروني قبل تسجيل الدخول',
  },
  labelRequireUserApproval: {
    en: 'Require User Approval',
    ar: 'تتطلب موافقة المستخدم',
  },
  descriptionRequireUserApproval: {
    en: 'Require an admin to approve new user registrations before they can log in',
    ar: 'اشتراط موافقة المسؤول على تسجيلات المستخدمين الجدد قبل تسجيل الدخول',
  },
  labelMemberTwoFactorMode: {
    en: 'Members Two-Factor Authentication',
    ar: 'المصادقة متعددة العوامل للأعضاء',
  },
  descriptionMemberTwoFactorMode: {
    en: 'Applies only to members — Admins, Editors, and Moderators manage their personal 2FA from their Admin User Account settings. Disabling clears existing member enrollments cleanly.',
    ar: 'تُطبّق هذه القاعدة على الأعضاء فقط — ويدير المديرون والمحررون والمشرفون المصادقة الثنائية لحساباتهم من إعدادات حساب المستخدم في لوحة التحكم. يؤدي التعطيل إلى إزالة تسجيلات الأعضاء الحالية.',
  },
  optionMemberTwoFactorDisabled: {
    en: 'Disable Multi-Factor Authentication for members',
    ar: 'تعطيل المصادقة متعددة العوامل للأعضاء',
  },
  optionMemberTwoFactorOptional: {
    en: 'Allow members to enable it if they want',
    ar: 'السماح للأعضاء بتفعيلها إذا رغبوا بذلك',
  },
  optionMemberTwoFactorRequired: {
    en: 'Force multi-factor authentication — all members must activate it and cannot log in without it',
    ar: 'فرض المصادقة متعددة العوامل — يجب على جميع الأعضاء تفعيلها ولا يتم تسجيل الدخول بدونها',
  },
  labelForceAdminPanelTwoFactor: {
    en: 'Force 2FA for Accessing Admin Panel',
    ar: 'فرض المصادقة الثنائية للوصول إلى لوحة التحكم',
  },
  descriptionForceAdminPanelTwoFactor: {
    en: 'Require any user whose role grants access to the Admin Panel (Admins, Editors, Moderators, and any custom admin-panel roles defined to work with Asaas roles) to activate two-factor authentication before accessing /admin.',
    ar: 'إلزام أي مستخدم يتيح له دوره الوصول إلى لوحة التحكم (المديرون والمحررون والمشرفون وأي أدوار مخصصة للوحة التحكم) بتفعيل المصادقة الثنائية قبل الوصول إلى لوحة التحكم.',
  },
  labelGoogleOAuthCredentials: {
    en: 'Google OAuth Credentials',
    ar: 'بيانات اعتماد جوجل',
  },
  labelGithubOAuthCredentials: {
    en: 'GitHub OAuth Credentials',
    ar: 'بيانات اعتماد GitHub',
  },
  labelTwitterOAuthCredentials: {
    en: 'Twitter OAuth Credentials',
    ar: 'بيانات اعتماد تويتر',
  },
  labelLinkedinOAuthCredentials: {
    en: 'LinkedIn OAuth Credentials',
    ar: 'بيانات اعتماد لينكدإن',
  },
  labelUserDeletionHandling: {
    en: 'User Deletion Handling',
    ar: 'معالجة حذف المستخدم',
  },
  descriptionUserDeletionHandling: {
    en: 'Configure how user-linked data is handled when a user is deleted.',
    ar: 'تكوين كيفية التعامل مع البيانات المرتبطة بالمستخدم عند حذفه.',
  },
  labelAnonymousUser: {
    en: 'Anonymous User',
    ar: 'مستخدم مجهول',
  },
  descriptionAnonymousUser: {
    en: 'Used when a collection policy is set to anonymize. Pick a dedicated placeholder user for preserved records.',
    ar: 'يُستخدم عندما يتم ضبط سياسة التجميع على مجهول. اختر مستخدمًا مخصصًا للسجلات المحفوظة.',
  },
  labelCollectionPolicies: {
    en: 'Collection Policies',
    ar: 'سياسات التجميع',
  },
  descriptionCollectionPolicies: {
    en: 'Rows are generated automatically from Payload collections that relate to users.',
    ar: 'يتم إنشاء الصفوف تلقائيًا من تجميعات Payload التي ترتبط بالمستخدمين.',
  },
  labelCollection: {
    en: 'Collection',
    ar: 'التجميع',
  },
  descriptionCollection: {
    en: 'Generated automatically from Payload collection slugs.',
    ar: 'تُنشأ تلقائيًا من أسماء تجميعات Payload.',
  },
  labelStrategy: {
    en: 'Strategy',
    ar: 'الاستراتيجية',
  },
  descriptionStrategy: {
    en: 'Delete removes the related records. Keep leaves them unchanged. Anonymize moves them to the configured anonymous user. Reassign moves them to another selected user.',
    ar: 'خيار Delete يحذف السجلات المرتبطة. خيار Keep يبقيها دون تغيير. خيار Anonymize ينقلها إلى المستخدم المجهول المحدد. خيار Reassign ينقلها إلى مستخدم آخر محدد.',
  },
  optionStrategyDelete: {
    en: 'Delete',
    ar: 'حذف',
  },
  optionStrategyKeep: {
    en: 'Keep',
    ar: 'احتفاظ',
  },
  optionStrategyAnonymize: {
    en: 'Anonymize',
    ar: 'إخفاء الهوية',
  },
  optionStrategyReassign: {
    en: 'Reassign',
    ar: 'إعادة تعيين',
  },
  labelReplacementUser: {
    en: 'Replacement User',
    ar: 'المستخدم البديل',
  },
  descriptionReplacementUser: {
    en: 'Required only when the strategy is set to reassign.',
    ar: 'مطلوب فقط عندما يتم ضبط الاستراتيجية على إعادة تعيين.',
  },
}
