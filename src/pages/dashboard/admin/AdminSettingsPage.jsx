import { useState, useEffect, useRef } from 'react'
import AdminSidebar from '../../../components/dashboard/AdminSidebar'
import AdminHeader from '../../../components/dashboard/AdminHeader'
import { useAuth } from '../../../context/AuthContext'
import authService from '../../../services/authService'
import { EditableUserAvatar } from '../../../components/common/UserAvatar'
import api from '../../../services/api'
import {
  Percent,
  FileText,
  Ship,
  Truck,
  Plane,
  FileCheck2,
  Download,
  Shield,
  HelpCircle,
  Bold,
  Italic,
  Underline,
  List,
  Link2,
  Mail,
  MessageSquare,
  Webhook,
  CheckCircle,
  AlertCircle,
  Eye,
  X,
  Sliders,
  Plus,
  Landmark,
  Trash2,
  Edit3
} from 'lucide-react'

// Policy default texts matching screenshot exactly
const policyDocuments = {
  terms: `مرحباً بك في منصة MEYNAA Logistics.
باستخدامك للمنصة فإنك توافق على الشروط والأحكام الموضحة أدناه، والتي تنظم العلاقة بينك وبين المنصة وتضمن حقوق المستوردين ومزودي الخدمات اللوجستية وفق الأنظمة المعتمدة.`,
  privacy: `سياسة الخصوصية
ماذا نجمع؟
البيانات الأساسية: الاسم، الهاتف، البريد الإلكتروني، بيانات الموقع: GPS لمتابعة حركة الشحن، بيانات الجهاز: معرّف الجهاز، IP

لماذا نستخدمها؟
لتقديم الخدمات، للتسليم الصحيح، للتواصل معك، لتحسين المنصة

مع من نشاركها؟
الموظفون المعنيون، شركاء التوصيل، الجهات القانونية`,
  faqs: `أسئلة المساعدة الشائعة - منصة MEYNAA Logistics:
1. كيفية تتبع الشحنة؟ عبر إدخال رقم التتبع في قسم إدارة الشحنات.
2. ما هي طرق الدفع؟ التحويل البنكي المباشر (100% خارج الموقع عبر الحسابات البنكية المعتمدة وإشعار التحويل).
3. التخليص الجمركي؟ يتم رفع المستندات المطلوبة عبر بوابة المستندات الرقمية.`
}

// Initial FAQs matching media_1794246657414_784d221b.png
const initialFaqs = [
  {
    id: 1,
    question: 'كيفية تتبع شحنتي؟',
    answer:
      'يمكنك تتبع شحنتك بسهولة من خلال الدخول إلى حسابك في المنصة، ثم الانتقال إلى قسم «تتبع الشحنات» وإدخال رقم التتبع الخاص بشحنتك، ستظهر لك آخر التحديثات المتعلقة بموقع الشحنة، وحالتها ومراحل وصولها حتى التسليم.',
    date: '2026/8/14 - 6:12 PM'
  },
  {
    id: 2,
    question: 'ما هي رسوم الشحن؟',
    answer:
      'تختلف رسوم الشحن حسب عدة عوامل، منها وزن الشحنة وأبعادها، ومكان الاستلام والتسليم، ونوع خدمة الشحن المطلوبة، يمكنك معرفة التكلفة التقديرية قبل تأكيد طلب الشحن من خلال المنصة، وقد تُضاف رسوم جمركية أو رسوم أخرى حسب الوجهة.',
    date: '2026/8/14 - 4:20 PM'
  },
  {
    id: 3,
    question: 'كيف أتعامل مع تأخير الشحنة؟',
    answer:
      'إذا تأخرت شحنتك عن موعد التسليم المتوقع، يمكنك أولاً التحقق من حالة الشحنة عبر خدمة التتبع. إذا لم تظهر تحديثات جديدة أو استمر التأخير، يرجى التواصل مع فريق الدعم الفني وتزويدهم برقم الشحنة لمساعدتك في معرفة سبب التأخير ومتابعة المشكلة.',
    date: '2026/8/14 - 4:10 PM'
  },
  {
    id: 4,
    question: 'ما هي المستندات المطلوبة للتخليص الجمركي؟',
    answer:
      'تختلف المستندات المطلوبة حسب نوع البضائع وبلد الاستيراد والتصدير، ولكنها غالباً تشمل:\nالفاتورة التجارية\nقائمة التعبئة (Packing List)\nبوليصة الشحن\nشهادة المنشأ عند الحاجة\nالتصاريح أو الشهادات الخاصة لبعض أنواع البضائع',
    date: '2026/8/14 - 3:00 PM'
  },
  {
    id: 5,
    question: 'كيفية التواصل المباشر مع فريق الدعم الفني؟',
    answer:
      'يمكنك التواصل مع فريق الدعم الفني من خلال قسم «اتصل بنا» في المنصة، أو عبر قنوات التواصل المتاحة مثل المحادثة المباشرة والبريد الإلكتروني، يرجى توضيح المشكلة وإرفاق رقم الشحنة إن وجد، حتى يتمكن فريق الدعم من مساعدتك بشكل أسرع.',
    date: '2026/8/14 - 2:30 PM'
  },
  {
    id: 6,
    question: 'ما هي طرق الدفع المعتمدة في منصة ميناء؟',
    answer:
      'تتم جميع التسويات والمدفوعات بنسبة 100% عبر التحويل البنكي المباشر خارج الموقع إلى الحسابات البنكية المعتمدة، ثم رفع إشعار التحويل عبر المنصة لمراجعته وتأكيده دون أي بطاقات أو بوابات دفع إلكترونية وسيطة.',
    date: '2026/8/14 - 1:30 PM'
  }
]

function PolicyToolbar({ onFormat, onList }) {
  return (
    <div className="flex flex-wrap items-center justify-start gap-1 pb-3 mb-4 border-b border-gray-100 text-gray-600">
      <button
        type="button"
        onClick={() => onFormat('**', '**', 'نص عريض')}
        className="p-1.5 hover:bg-gray-100 rounded-lg text-[#011222] transition-colors cursor-pointer"
        title="عريض (Bold)"
      >
        <Bold className="w-4 h-4 font-black" />
      </button>
      <button
        type="button"
        onClick={() => onFormat('*', '*', 'نص مائل')}
        className="p-1.5 hover:bg-gray-100 rounded-lg text-[#011222] transition-colors cursor-pointer"
        title="مائل (Italic)"
      >
        <Italic className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => onFormat('<u>', '</u>', 'نص مسطر')}
        className="p-1.5 hover:bg-gray-100 rounded-lg text-[#011222] transition-colors cursor-pointer"
        title="تسطير (Underline)"
      >
        <Underline className="w-4 h-4" />
      </button>
      <span className="w-px h-4 bg-gray-200 mx-1"></span>
      <button
        type="button"
        onClick={onList}
        className="p-1.5 hover:bg-gray-100 rounded-lg text-[#011222] transition-colors cursor-pointer"
        title="قائمة نقطية"
      >
        <List className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => onFormat('[', '](https://meynaa.com)', 'نص الرابط')}
        className="p-1.5 hover:bg-gray-100 rounded-lg text-[#011222] transition-colors cursor-pointer"
        title="إدراج رابط"
      >
        <Link2 className="w-4 h-4" />
      </button>
    </div>
  )
}

export default function AdminSettingsPage() {
  const { user: authUser } = useAuth() || {}
  const currentUser = authUser || authService.getCurrentUser()
  const [searchQuery, setSearchQuery] = useState('')
  const [toastMessage, setToastMessage] = useState('')
  const [toastType, setToastType] = useState('success')
  const [showPreviewModal, setShowPreviewModal] = useState(false)
  const toastTimerRef = useRef(null)
  const privacyTextareaRef = useRef(null)
  const generalTextareaRef = useRef(null)

  // Active View: 'general' (Commission + Terms + Gateways), 'privacy' (Privacy Policy), or 'faqs' (FAQs matching screenshot)
  const [activeView, setActiveView] = useState('general')

  // FAQs State
  const [faqs, setFaqs] = useState(initialFaqs)
  const [showAddFaqModal, setShowAddFaqModal] = useState(false)
  const [newFaqQuestion, setNewFaqQuestion] = useState('')
  const [newFaqAnswer, setNewFaqAnswer] = useState('')

  // Sector Commissions State
  const [commissions, setCommissions] = useState({
    sea: '2.50',
    land: '1.50',
    customs: '1.00',
    air: '3.00'
  })

  // Selected Policy Tab: 'terms', 'privacy', 'faqs'
  const [selectedPolicyTab, setSelectedPolicyTab] = useState('terms')
  const [policyTexts, setPolicyTexts] = useState(policyDocuments)
  const [policyUpdatedAt, setPolicyUpdatedAt] = useState(null)

  // Gateways & Messaging State
  const [gateways, setGateways] = useState({
    emailEnabled: true,
    emailAddress: 'noreply@meynaa.com',
    smsEnabled: true,
    smsSender: 'MEYNAA Logistics',
    webhookEnabled: true,
    webhookUrl: 'https://api.meynaa.com/webhook'
  })

  // Platform Bank Accounts / IBAN Management State
  const [bankAccounts, setBankAccounts] = useState([])
  const [loadingBanks, setLoadingBanks] = useState(true)
  const [savingBank, setSavingBank] = useState(false)
  const [editingBankId, setEditingBankId] = useState(null)
  const [bankForm, setBankForm] = useState({
    bankNameAr: '',
    accountName: 'شركة ميناء للخدمات اللوجستية',
    ibanNumber: '',
    accountNum: '',
    swiftCode: '',
    currency: 'SAR'
  })

  // Saving States
  const [savingCommissions, setSavingCommissions] = useState(false)
  const [savingPolicy, setSavingPolicy] = useState(false)
  const [savingGateways, setSavingGateways] = useState(false)
  const [savingFaq, setSavingFaq] = useState(false)

  const showToast = (msg, type = 'success') => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current)
    }
    setToastType(type)
    setToastMessage(msg)
    toastTimerRef.current = setTimeout(() => {
      setToastMessage('')
    }, 3500)
  }

  // قراءة نسب العمولات والسياسات والأسئلة الشائعة والحسابات البنكية الحية من قاعدة البيانات
  useEffect(() => {
    api.get('/admin/config')
      .then((res) => {
        if (res?.data) {
          setCommissions({
            sea: String(res.data.commissionSea ?? '2.50'),
            land: String(res.data.commissionLand ?? '1.50'),
            customs: String(res.data.commissionCustom ?? '1.00'),
            air: String(res.data.commissionAir ?? '3.00')
          })

          setPolicyTexts((prev) => ({
            terms: res.data.termsText ?? prev.terms,
            privacy: res.data.privacyText ?? prev.privacy,
            faqs: res.data.faqsText ?? prev.faqs
          }))

          if (res.data.faqs) {
            try {
              const parsedFaqs = typeof res.data.faqs === 'string'
                ? JSON.parse(res.data.faqs)
                : res.data.faqs
              if (Array.isArray(parsedFaqs)) {
                setFaqs(parsedFaqs)
              }
            } catch {
              // Keep current FAQs if stored payload is malformed
            }
          }

          if (res.data.updatedAt) {
            setPolicyUpdatedAt(res.data.updatedAt)
          }

          if (
            res.data.emailGatewayAddress !== undefined ||
            res.data.emailGatewayEnabled !== undefined ||
            res.data.smsGatewaySender !== undefined ||
            res.data.webhookUrl !== undefined
          ) {
            const loadedSms = res.data.smsGatewaySender
            setGateways({
              emailEnabled: res.data.emailGatewayEnabled ?? true,
              emailAddress: res.data.emailGatewayAddress || 'noreply@meynaa.com',
              smsEnabled: res.data.smsGatewayEnabled ?? true,
              smsSender:
                !loadedSms || loadedSms === 'شركة الاتصالات الفلسطينية'
                  ? 'MEYNAA Logistics'
                  : loadedSms,
              webhookEnabled: res.data.webhookEnabled ?? true,
              webhookUrl: res.data.webhookUrl || 'https://api.meynaa.com/webhook'
            })
          }
        }
      })
      .catch((err) => {
        showToast(err?.data?.message || err?.message || 'تعذر تحميل إعدادات المنصة من قاعدة البيانات', 'error')
      })

    api.get('/admin/bank-accounts')
      .then((res) => {
        if (Array.isArray(res?.data)) {
          setBankAccounts(res.data)
        }
      })
      .catch(() => {})
      .finally(() => setLoadingBanks(false))

    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  const applyMarkdownFormat = (targetKey, before, after = '', placeholder = '') => {
    const el = targetKey === 'privacy' ? privacyTextareaRef.current : generalTextareaRef.current
    if (!el) return

    const currentVal = typeof el.value === 'string' ? el.value : (policyTexts[targetKey] || '')
    const start = el.selectionStart ?? currentVal.length
    const end = el.selectionEnd ?? currentVal.length
    const selected = currentVal.slice(start, end)

    // Toggle off if already wrapped around selection or around cursor
    const hasSurroundingMarkers =
      start >= before.length &&
      currentVal.slice(start - before.length, start) === before &&
      currentVal.slice(end, end + after.length) === after

    if (hasSurroundingMarkers) {
      const unwrapped =
        currentVal.slice(0, start - before.length) +
        selected +
        currentVal.slice(end + after.length)
      setPolicyTexts((prev) => ({
        ...prev,
        [targetKey]: unwrapped
      }))
      requestAnimationFrame(() => {
        el.focus()
        el.setSelectionRange(start - before.length, end - before.length)
      })
      return
    }

    if (
      selected &&
      selected.startsWith(before) &&
      selected.endsWith(after) &&
      selected.length >= before.length + after.length
    ) {
      const innerText = selected.slice(before.length, selected.length - after.length)
      const nextValue = currentVal.slice(0, start) + innerText + currentVal.slice(end)
      setPolicyTexts((prev) => ({
        ...prev,
        [targetKey]: nextValue
      }))
      requestAnimationFrame(() => {
        el.focus()
        el.setSelectionRange(start, start + innerText.length)
      })
      return
    }

    const inner = selected || placeholder
    const replacement = `${before}${inner}${after}`
    const nextValue = currentVal.slice(0, start) + replacement + currentVal.slice(end)

    setPolicyTexts((prev) => ({
      ...prev,
      [targetKey]: nextValue
    }))

    requestAnimationFrame(() => {
      el.focus()
      const selStart = start + before.length
      el.setSelectionRange(selStart, selStart + inner.length)
    })
  }

  const applyMarkdownList = (targetKey) => {
    const el = targetKey === 'privacy' ? privacyTextareaRef.current : generalTextareaRef.current
    if (!el) return

    const currentVal = typeof el.value === 'string' ? el.value : (policyTexts[targetKey] || '')
    const start = el.selectionStart ?? currentVal.length
    const end = el.selectionEnd ?? currentVal.length
    const selected = currentVal.slice(start, end)

    let replacement
    if (selected) {
      replacement = selected
        .split('\n')
        .map((line) => (line.startsWith('- ') ? line : `- ${line}`))
        .join('\n')
    } else {
      const needsNewline = start > 0 && currentVal[start - 1] !== '\n'
      replacement = `${needsNewline ? '\n' : ''}- عنصر قائمة`
    }

    const nextValue = currentVal.slice(0, start) + replacement + currentVal.slice(end)
    setPolicyTexts((prev) => ({
      ...prev,
      [targetKey]: nextValue
    }))

    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(start, start + replacement.length)
    })
  }

  // Handle Commissions Save
  const handleSaveCommissions = async (e) => {
    e.preventDefault()
    const payload = {
      commissionSea: Number(commissions.sea),
      commissionAir: Number(commissions.air),
      commissionLand: Number(commissions.land),
      commissionCustom: Number(commissions.customs)
    }
    if (!Object.values(payload).every((v) => Number.isFinite(v) && v >= 0 && v <= 100)) {
      showToast('يرجى إدخال نسب عمولة رقمية صالحة بين 0 و 100', 'error')
      return
    }

    try {
      setSavingCommissions(true)
      const res = await api.put('/admin/commissions', payload)
      if (res?.data) {
        setCommissions({
          sea: String(res.data.commissionSea ?? commissions.sea),
          land: String(res.data.commissionLand ?? commissions.land),
          customs: String(res.data.commissionCustom ?? commissions.customs),
          air: String(res.data.commissionAir ?? commissions.air)
        })
      }
      showToast('تم حفظ وتحديث نسب العمولات في قاعدة البيانات بنجاح', 'success')
    } catch (err) {
      showToast(err?.data?.message || err?.message || 'فشل حفظ نسب العمولات في قاعدة البيانات', 'error')
    } finally {
      setSavingCommissions(false)
    }
  }

  // Handle Policy Document Save
  const handleSavePolicy = async (tabOverride) => {
    const activeTab = typeof tabOverride === 'string' ? tabOverride : selectedPolicyTab
    const titles = {
      terms: 'شروط الاستخدام',
      privacy: 'سياسة الخصوصية',
      faqs: 'أسئلة المساعدة الشائعة'
    }
    try {
      setSavingPolicy(true)
      const res = await api.put('/admin/policy', {
        termsText: policyTexts.terms,
        privacyText: policyTexts.privacy,
        faqsText: policyTexts.faqs
      })
      if (res?.data?.updatedAt) {
        setPolicyUpdatedAt(res.data.updatedAt)
      }
      showToast(`تم حفظ وتحديث نصوص «${titles[activeTab] || titles.terms}» في قاعدة البيانات بنجاح`, 'success')
    } catch (err) {
      showToast(err?.data?.message || err?.message || 'فشل حفظ نصوص السياسات والشروط في قاعدة البيانات', 'error')
    } finally {
      setSavingPolicy(false)
    }
  }

  // Handle Gateway Toggle
  const handleToggleGateway = async (key) => {
    const nextGateways = { ...gateways, [key]: !gateways[key] }
    try {
      setSavingGateways(true)
      const res = await api.put('/admin/policy', {
        emailGatewayEnabled: nextGateways.emailEnabled,
        emailGatewayAddress: nextGateways.emailAddress.trim(),
        smsGatewayEnabled: nextGateways.smsEnabled,
        smsGatewaySender: nextGateways.smsSender.trim(),
        webhookEnabled: nextGateways.webhookEnabled,
        webhookUrl: nextGateways.webhookUrl.trim()
      })
      if (res?.data) {
        setGateways({
          emailEnabled: res.data.emailGatewayEnabled ?? nextGateways.emailEnabled,
          emailAddress: res.data.emailGatewayAddress ?? nextGateways.emailAddress,
          smsEnabled: res.data.smsGatewayEnabled ?? nextGateways.smsEnabled,
          smsSender: res.data.smsGatewaySender ?? nextGateways.smsSender,
          webhookEnabled: res.data.webhookEnabled ?? nextGateways.webhookEnabled,
          webhookUrl: res.data.webhookUrl ?? nextGateways.webhookUrl
        })
      } else {
        setGateways(nextGateways)
      }
      showToast('تم تحديث حالة البوابة وحفظها في قاعدة البيانات', 'success')
    } catch (err) {
      showToast(err?.data?.message || err?.message || 'فشل تحديث حالة البوابة في قاعدة البيانات', 'error')
    } finally {
      setSavingGateways(false)
    }
  }

  // Handle Gateways Configuration Save
  const handleSaveGateways = async () => {
    try {
      setSavingGateways(true)
      const res = await api.put('/admin/policy', {
        emailGatewayEnabled: gateways.emailEnabled,
        emailGatewayAddress: gateways.emailAddress.trim(),
        smsGatewayEnabled: gateways.smsEnabled,
        smsGatewaySender: gateways.smsSender.trim(),
        webhookEnabled: gateways.webhookEnabled,
        webhookUrl: gateways.webhookUrl.trim()
      })
      if (res?.data) {
        setGateways({
          emailEnabled: res.data.emailGatewayEnabled ?? gateways.emailEnabled,
          emailAddress: res.data.emailGatewayAddress ?? gateways.emailAddress,
          smsEnabled: res.data.smsGatewayEnabled ?? gateways.smsEnabled,
          smsSender: res.data.smsGatewaySender ?? gateways.smsSender,
          webhookEnabled: res.data.webhookEnabled ?? gateways.webhookEnabled,
          webhookUrl: res.data.webhookUrl ?? gateways.webhookUrl
        })
      }
      showToast('تم حفظ إعدادات البوابات في قاعدة البيانات بنجاح', 'success')
    } catch (err) {
      showToast(err?.data?.message || err?.message || 'فشل حفظ إعدادات البوابات في قاعدة البيانات', 'error')
    } finally {
      setSavingGateways(false)
    }
  }

  // Add new FAQ and persist to database
  const handleAddFaq = async (e) => {
    e.preventDefault()
    if (!newFaqQuestion.trim() || !newFaqAnswer.trim()) return

    const newEntry = {
      id: Date.now(),
      question: newFaqQuestion.trim(),
      answer: newFaqAnswer.trim(),
      date: new Date().toLocaleString('ar-SA')
    }

    const updatedFaqs = [newEntry, ...faqs]

    try {
      setSavingFaq(true)
      await api.put('/admin/policy', {
        faqs: JSON.stringify(updatedFaqs)
      })
      setFaqs(updatedFaqs)
      setShowAddFaqModal(false)
      setNewFaqQuestion('')
      setNewFaqAnswer('')
      showToast('تمت إضافة وحفظ السؤال الجديد في قاعدة البيانات بنجاح', 'success')
    } catch (err) {
      showToast(err?.data?.message || err?.message || 'فشل حفظ السؤال الجديد في قاعدة البيانات', 'error')
    } finally {
      setSavingFaq(false)
    }
  }

  // Platform Bank Account CRUD Handlers
  const resetBankForm = () => {
    setEditingBankId(null)
    setBankForm({
      bankNameAr: '',
      accountName: 'شركة ميناء للخدمات اللوجستية',
      ibanNumber: '',
      accountNum: '',
      swiftCode: '',
      currency: 'SAR'
    })
  }

  const handleSaveBankAccount = async (e) => {
    e.preventDefault()
    if (savingBank) return
    const payload = {
      bankNameAr: bankForm.bankNameAr.trim(),
      accountName: bankForm.accountName.trim(),
      ibanNumber: bankForm.ibanNumber.replace(/\s+/g, '').toUpperCase(),
      accountNum: bankForm.accountNum.trim(),
      swiftCode: bankForm.swiftCode.trim().toUpperCase(),
      currency: bankForm.currency.trim().toUpperCase() || 'SAR'
    }
    if (!payload.bankNameAr || !payload.accountName || payload.ibanNumber.length < 10 || !payload.accountNum) {
      showToast('يرجى إدخال اسم البنك واسم المستفيد ورقم الآيبان ورقم الحساب بشكل صحيح', 'error')
      return
    }

    try {
      setSavingBank(true)
      if (editingBankId) {
        const res = await api.put(`/admin/bank-accounts/${editingBankId}`, payload)
        if (res?.data) {
          setBankAccounts((prev) => prev.map((b) => (b.id === editingBankId ? res.data : b)))
        }
        showToast('تم تحديث بيانات الحساب البنكي بنجاح', 'success')
      } else {
        const res = await api.post('/admin/bank-accounts', payload)
        if (res?.data) {
          setBankAccounts((prev) => [...prev, res.data])
        }
        showToast('تمت إضافة الحساب البنكي المعتمد بنجاح', 'success')
      }
      resetBankForm()
    } catch (err) {
      showToast(err?.data?.message || err?.message || 'تعذر حفظ الحساب البنكي', 'error')
    } finally {
      setSavingBank(false)
    }
  }

  const handleToggleBankAccountActive = async (account) => {
    if (savingBank) return
    try {
      setSavingBank(true)
      const res = await api.put(`/admin/bank-accounts/${account.id}`, {
        isActive: !account.isActive
      })
      if (res?.data) {
        setBankAccounts((prev) => prev.map((b) => (b.id === account.id ? res.data : b)))
      }
      showToast(
        !account.isActive ? 'تم تفعيل الحساب البنكي للمدفوعات المباشرة' : 'تم إيقاف الحساب البنكي مؤقتاً',
        'success'
      )
    } catch (err) {
      showToast(err?.data?.message || err?.message || 'تعذر تحديث حالة الحساب البنكي', 'error')
    } finally {
      setSavingBank(false)
    }
  }

  const handleEditBankAccount = (account) => {
    setEditingBankId(account.id)
    setBankForm({
      bankNameAr: account.bankNameAr || '',
      accountName: account.accountName || '',
      ibanNumber: account.ibanNumber || '',
      accountNum: account.accountNum || '',
      swiftCode: account.swiftCode || '',
      currency: account.currency || 'SAR'
    })
  }

  const handleDeleteBankAccount = async (account) => {
    if (savingBank) return
    try {
      setSavingBank(true)
      const res = await api.delete(`/admin/bank-accounts/${account.id}`)
      if (res?.data?.deactivated && res?.data?.account) {
        setBankAccounts((prev) =>
          prev.map((b) => (b.id === account.id ? res.data.account : b))
        )
        showToast('تم تعطيل الحساب البنكي لوجود حوالات مرتبطة به', 'success')
      } else {
        setBankAccounts((prev) => prev.filter((b) => b.id !== account.id))
        if (editingBankId === account.id) resetBankForm()
        showToast('تم حذف الحساب البنكي بنجاح', 'success')
      }
    } catch (err) {
      showToast(err?.data?.message || err?.message || 'تعذر حذف الحساب البنكي', 'error')
    } finally {
      setSavingBank(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F6F9] font-almarai flex" dir="rtl">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed top-6 left-1/2 -translate-x-1/2 z-50 bg-[#011222] text-white px-6 py-3 rounded-xl shadow-2xl flex items-center gap-3 border animate-fade-in ${
            toastType === 'error' ? 'border-red-500/70' : 'border-[#FB8731]/40'
          }`}
        >
          {toastType === 'error' ? (
            <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
          ) : (
            <CheckCircle className="w-5 h-5 text-[#009F65] shrink-0" />
          )}
          <span className="font-semibold text-sm">{toastMessage}</span>
        </div>
      )}

      {/* Add FAQ Modal */}
      {showAddFaqModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="إضافة سؤال جديد للمساعدة"
          className="fixed inset-0 bg-[#011222]/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto animate-fade-in"
        >
          <div className="bg-white rounded-3xl w-full max-w-lg p-6 lg:p-8 shadow-2xl border border-gray-100 text-right">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100 mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-orange-50 text-[#FB8731] flex items-center justify-center">
                  <HelpCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-[#011222] text-base">إضافة سؤال جديد للمساعدة</h3>
                  <p className="text-[11px] text-gray-400 font-medium">سيظهر السؤال لجميع مستخدمي المنصة</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="إغلاق النافذة"
                onClick={() => setShowAddFaqModal(false)}
                className="w-8 h-8 rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-700 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddFaq} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">نص السؤال:</label>
                <input
                  type="text"
                  value={newFaqQuestion}
                  onChange={(e) => setNewFaqQuestion(e.target.value)}
                  placeholder="مثال: كيفية تتبع الشحنة الدولية؟"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 text-xs text-[#011222] focus:outline-none focus:border-[#FB8731]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">الإجابة التفصيلية:</label>
                <textarea
                  rows="4"
                  value={newFaqAnswer}
                  onChange={(e) => setNewFaqAnswer(e.target.value)}
                  placeholder="اكتب الإجابة الشاملة هنا..."
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 text-xs text-[#011222] focus:outline-none focus:border-[#FB8731] resize-none"
                  required
                ></textarea>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={savingFaq}
                  className="flex-1 bg-[#011222] hover:bg-[#02203d] disabled:opacity-60 text-white py-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md shadow-[#011222]/20"
                >
                  <Plus className="w-4 h-4 text-[#FB8731]" />
                  <span>{savingFaq ? 'جارٍ الحفظ...' : 'إضافة السؤال'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddFaqModal(false)}
                  className="px-6 bg-gray-100 hover:bg-gray-200 text-gray-700 py-3 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Live Privacy Policy Preview Modal */}
      {showPreviewModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="معاينة سياسة الخصوصية المعتمدة"
          className="fixed inset-0 bg-[#011222]/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto animate-fade-in"
        >
          <div className="bg-white rounded-3xl w-full max-w-2xl p-6 lg:p-8 shadow-2xl border border-gray-100 text-right">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100 mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0284C7] flex items-center justify-center">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-[#011222] text-base">معاينة سياسة الخصوصية المعتمدة</h3>
                  <p className="text-[11px] text-gray-400 font-medium">النسخة المعروضة للجمهور والمستخدمين</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="إغلاق النافذة"
                onClick={() => setShowPreviewModal(false)}
                className="w-8 h-8 rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-700 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-gray-50/70 p-6 rounded-2xl border border-gray-100 space-y-4 text-xs leading-relaxed text-gray-700 whitespace-pre-line font-medium max-h-[60vh] overflow-y-auto">
              {policyTexts.privacy}
            </div>

            <div className="flex justify-end pt-5">
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                className="px-6 bg-[#011222] hover:bg-[#02203d] text-white py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                إغلاق المعاينة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Sidebar */}
      <AdminSidebar activePath="/admin/settings" />

      {/* Main Content Area */}
      <main className="flex-1 mr-0 lg:mr-[280px] flex flex-col min-h-screen select-none overflow-x-hidden min-w-0">
        {/* Top Header Bar pinned edge-to-edge matching screenshot */}
        <AdminHeader searchValue={searchQuery} onSearch={setSearchQuery} />

        {/* Inner Content Area */}
        <div className="p-6 lg:p-8 space-y-6">
          {/* Quick Sub-Navigation Pills to toggle between General Settings, Privacy Policy, and FAQs */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="text-right">
              <h1 className="text-2xl font-black text-[#011222] tracking-tight">
                {activeView === 'privacy'
                  ? 'سياسة الخصوصية'
                  : activeView === 'faqs'
                  ? 'أسئلة المساعدة الشائعة'
                  : 'إعدادات المنصة وسياسات التشغيل'}
              </h1>
              {activeView === 'privacy' && (
                <p className="text-xs text-gray-500 font-medium mt-1">
                  قم بمراجعة وتحديث سياسة الخصوصية الخاصة بالمنصة
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 bg-white p-1.5 rounded-2xl border border-gray-200/80 shadow-2xs">
              <button
                type="button"
                onClick={() => {
                  setActiveView('general')
                  setSelectedPolicyTab('terms')
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                  activeView === 'general'
                    ? 'bg-[#011222] text-white shadow-sm'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                <Sliders className="w-3.5 h-3.5 text-[#FB8731]" />
                <span>إعدادات المنصة العامة</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveView('privacy')
                  setSelectedPolicyTab('privacy')
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                  activeView === 'privacy'
                    ? 'bg-[#0084D1] text-white shadow-sm'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>سياسة الخصوصية</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveView('faqs')
                  setSelectedPolicyTab('faqs')
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                  activeView === 'faqs'
                    ? 'bg-[#0084D1] text-white shadow-sm'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>أسئلة المساعدة الشائعة</span>
              </button>
            </div>
          </div>

          {/* ========================================================= */}
          {/* VIEW C: FAQs TABLE VIEW matching media_1794246657414_784d221b.png */}
          {/* ========================================================= */}
          {activeView === 'faqs' && (
            <div className="space-y-6 animate-fade-in">
              {/* Top Row matching screenshot: Title on right + Add Question button on left */}
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setShowAddFaqModal(true)}
                  className="bg-[#011222] hover:bg-[#02203d] text-white px-6 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all shadow-md shadow-[#011222]/15 cursor-pointer active:scale-95"
                >
                  <Plus className="w-4 h-4 text-white" />
                  <span>إضافة سؤال جديد</span>
                </button>

                <h2 className="text-xl font-black text-[#011222]">أسئلة المساعدة الشائعة</h2>
              </div>

              {/* FAQs Table Container matching screenshot */}
              <div className="bg-white rounded-3xl shadow-sm border border-gray-200/80 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead>
                      <tr className="bg-[#F0F6FB] text-gray-700 font-bold border-b border-gray-200/80">
                        <th className="py-4 px-6 text-center text-gray-700 font-bold w-48">التاريخ</th>
                        <th className="py-4 px-6 text-center text-gray-700 font-bold">الإجابات</th>
                        <th className="py-4 px-6 text-right text-gray-700 font-bold w-64">الأسئلة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {faqs.map((item) => (
                        <tr key={item.id} className="hover:bg-gray-50/60 transition-colors">
                          {/* Date (Left in RTL) */}
                          <td className="py-5 px-6 text-gray-500 font-medium dir-ltr text-center align-middle text-xs font-mono">
                            {item.date}
                          </td>

                          {/* Answer (Middle) */}
                          <td className="py-5 px-6 text-gray-600 leading-relaxed font-medium align-middle text-right text-xs whitespace-pre-line">
                            {item.answer}
                          </td>

                          {/* Question (Right in RTL) */}
                          <td className="py-5 px-6 font-bold text-[#011222] text-xs align-middle text-right">
                            {item.question}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* VIEW A: DEDICATED PRIVACY POLICY VIEW matching media_1794246580177_c337e8cd.png */}
          {/* ========================================================= */}
          {activeView === 'privacy' && (
            <div className="space-y-6 animate-fade-in">
              {/* Status & Preview Card matching screenshot top */}
              <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-200/80 flex flex-col sm:flex-row items-center justify-between gap-4">
                {/* Right (in RTL): Preview Button */}
                <button
                  type="button"
                  onClick={() => setShowPreviewModal(true)}
                  className="px-6 py-2.5 border-2 border-[#0084D1] text-[#0084D1] hover:bg-sky-50 rounded-2xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-2xs active:scale-95"
                >
                  <Eye className="w-4 h-4 text-[#0084D1]" />
                  <span>معاينة الصفحة</span>
                </button>

                {/* Left (in RTL): Active Badge & Last update text */}
                <div className="flex items-center gap-3">
                  <span className="text-xs text-gray-400 font-medium font-mono dir-ltr">
                    آخر تحديث: {policyUpdatedAt ? new Date(policyUpdatedAt).toLocaleString('ar-SA') : 'غير محدد بعد'}
                  </span>
                  <span className="px-4 py-1 rounded-full text-xs font-bold bg-[#E6F9F0] text-[#009F65] border border-emerald-200/80">
                    مفعلة
                  </span>
                </div>
              </div>

              {/* Dark Banner: محتوى سياسة الخصوصية */}
              <div className="flex justify-start">
                <div className="bg-[#011222] text-white px-8 py-2 rounded-2xl text-xs font-black shadow-md shadow-[#011222]/15">
                  محتوى سياسة الخصوصية
                </div>
              </div>

              {/* Container with Toolbar & Rich Editor matching screenshot */}
              <div className="bg-[#F0F6FB] rounded-3xl p-6 border border-sky-100/70 shadow-sm">
                <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                  {/* Rich Text Toolbar */}
                  <PolicyToolbar
                    onFormat={(before, after, placeholder) =>
                      applyMarkdownFormat('privacy', before, after, placeholder)
                    }
                    onList={() => applyMarkdownList('privacy')}
                  />

                  {/* Textarea matching screenshot content */}
                  <textarea
                    ref={privacyTextareaRef}
                    rows="11"
                    value={policyTexts.privacy}
                    onChange={(e) => {
                      const val = e.target.value
                      setPolicyTexts((prev) => ({
                        ...prev,
                        privacy: val
                      }))
                    }}
                    className="w-full bg-gray-50/40 border border-gray-200/80 rounded-xl p-5 text-sm text-[#011222] leading-relaxed font-medium focus:outline-none focus:border-[#0084D1] resize-none mb-4 text-right"
                  ></textarea>

                  {/* Save button matching screenshot */}
                  <div className="flex justify-start">
                    <button
                      type="button"
                      disabled={savingPolicy}
                      onClick={() => handleSavePolicy('privacy')}
                      className="bg-[#011222] hover:bg-[#02203d] disabled:opacity-60 text-white px-6 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all shadow-md shadow-[#011222]/15 cursor-pointer active:scale-95"
                    >
                      <span>{savingPolicy ? 'جارٍ الحفظ...' : 'حفظ التغييرات'}</span>
                      <Download className="w-3.5 h-3.5 text-[#FB8731]" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* VIEW B: GENERAL PLATFORM SETTINGS matching previous screenshot */}
          {/* ========================================================= */}
          {activeView === 'general' && (
            <div className="space-y-6 animate-fade-in">
              {/* ADMIN PERSONAL PROFILE AVATAR STRIP */}
              <div className="bg-[#011222] rounded-3xl px-6 py-5 shadow-lg text-white flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4 text-right">
                  <EditableUserAvatar
                    user={currentUser}
                    name={currentUser?.fullName || 'أحمد المدير العام'}
                    fallback="أم"
                    onNotify={(msg, isError) => showToast(msg, isError ? 'error' : 'success')}
                  />
                  <div>
                    <h2 className="text-base font-black text-white">
                      {currentUser?.fullName || 'أحمد المدير العام'}
                    </h2>
                    <p className="text-xs text-white/75 font-bold mt-0.5">
                      {currentUser?.companyProfile?.jobTitle || 'مدير المنصة'}
                    </p>
                    <p className="text-[11px] text-white/50 font-mono mt-0.5">
                      {currentUser?.email || ''}
                    </p>
                  </div>
                </div>
                <span className="bg-[#FB8731]/20 border border-[#FB8731]/40 text-[#FB8731] text-xs font-bold px-4 py-2 rounded-xl">
                  الصورة الشخصية لحساب الإدارة
                </span>
              </div>

              {/* SECTION 1: ضبط عمولة المنصة لكل قطاع */}
              <div className="bg-[#F0F6FB] rounded-3xl p-6 border border-sky-100/70 shadow-sm">
                {/* Header Dark Pill & Subtitle */}
                <div className="flex flex-col items-start mb-6 text-right">
                  <div className="bg-[#011222] text-white px-7 py-2 rounded-2xl text-xs font-black flex items-center gap-2 shadow-md shadow-[#011222]/15">
                    <span>ضبط عمولة المنصة لكل قطاع</span>
                    <div className="w-4 h-4 rounded-full border border-white/60 flex items-center justify-center text-[10px]">
                      <Percent className="w-2.5 h-2.5" />
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 font-medium mt-2">
                    يمكنك تحديد عمولة المنصة لكل قطاع من القطاعات التالية
                  </p>
                </div>

                {/* Form row: Save button on left + 4 cards on right */}
                <form onSubmit={handleSaveCommissions} className="flex flex-col lg:flex-row items-center gap-4">
                  {/* Save Button on the far left */}
                  <button
                    type="submit"
                    disabled={savingCommissions}
                    className="w-full lg:w-auto bg-[#011222] hover:bg-[#02203d] disabled:opacity-60 text-white px-7 py-4 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-md shadow-[#011222]/15 cursor-pointer active:scale-95"
                  >
                    <span>{savingCommissions ? 'جارٍ الحفظ...' : 'حفظ التغييرات'}</span>
                    <Download className="w-4 h-4 text-[#FB8731]" />
                  </button>

                  {/* 4 Sector Cards with Harmonized Translucent Tinted Backgrounds */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 flex-1 w-full">
                    {/* 1. Sea Freight (Translucent Sky Blue Tint) */}
                    <div className="bg-[#F0F9FF]/80 backdrop-blur-xs rounded-2xl p-4 border border-[#BAE6FD]/70 hover:border-[#0284C7]/50 shadow-[0_2px_12px_rgba(2,132,199,0.04)] hover:shadow-md transition-all flex flex-col items-center text-center">
                      <div className="w-10 h-10 rounded-xl bg-white/90 border border-[#BAE6FD] flex items-center justify-center text-[#0284C7] mb-2 shadow-xs">
                        <Ship className="w-5 h-5" />
                      </div>
                      <h4 className="text-xs font-black text-[#0369A1] mb-2">شحن بحري</h4>
                      <div className="flex items-center gap-1.5 bg-white/90 px-3 py-1.5 rounded-xl border border-[#BAE6FD] w-32 justify-center shadow-xs">
                        <span className="text-xs font-bold text-gray-400">%</span>
                        <input
                          type="text"
                          value={commissions.sea}
                          onChange={(e) => setCommissions({ ...commissions, sea: e.target.value })}
                          className="w-14 bg-transparent text-center text-xs font-black text-[#011222] font-mono focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* 2. Land Freight (Translucent Meynaa Orange Tint) */}
                    <div className="bg-[#FFF7ED]/80 backdrop-blur-xs rounded-2xl p-4 border border-[#FED7AA]/70 hover:border-[#FB8731]/50 shadow-[0_2px_12px_rgba(251,135,49,0.04)] hover:shadow-md transition-all flex flex-col items-center text-center">
                      <div className="w-10 h-10 rounded-xl bg-white/90 border border-[#FED7AA] flex items-center justify-center text-[#FB8731] mb-2 shadow-xs">
                        <Truck className="w-5 h-5" />
                      </div>
                      <h4 className="text-xs font-black text-[#C2410C] mb-2">شحن بري</h4>
                      <div className="flex items-center gap-1.5 bg-white/90 px-3 py-1.5 rounded-xl border border-[#FED7AA] w-32 justify-center shadow-xs">
                        <span className="text-xs font-bold text-gray-400">%</span>
                        <input
                          type="text"
                          value={commissions.land}
                          onChange={(e) => setCommissions({ ...commissions, land: e.target.value })}
                          className="w-14 bg-transparent text-center text-xs font-black text-[#011222] font-mono focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* 3. Customs Clearance (Translucent Emerald Green Tint) */}
                    <div className="bg-[#ECFDF5]/80 backdrop-blur-xs rounded-2xl p-4 border border-[#A7F3D0]/70 hover:border-[#009F65]/50 shadow-[0_2px_12px_rgba(0,159,101,0.04)] hover:shadow-md transition-all flex flex-col items-center text-center">
                      <div className="w-10 h-10 rounded-xl bg-white/90 border border-[#A7F3D0] flex items-center justify-center text-[#009F65] mb-2 shadow-xs">
                        <FileCheck2 className="w-5 h-5" />
                      </div>
                      <h4 className="text-xs font-black text-[#047857] mb-2">تخليص جمركي</h4>
                      <div className="flex items-center gap-1.5 bg-white/90 px-3 py-1.5 rounded-xl border border-[#A7F3D0] w-32 justify-center shadow-xs">
                        <span className="text-xs font-bold text-gray-400">%</span>
                        <input
                          type="text"
                          value={commissions.customs}
                          onChange={(e) => setCommissions({ ...commissions, customs: e.target.value })}
                          className="w-14 bg-transparent text-center text-xs font-black text-[#011222] font-mono focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* 4. Air Freight (Translucent Purple Tint) */}
                    <div className="bg-[#F5F3FF]/80 backdrop-blur-xs rounded-2xl p-4 border border-[#DDD6FE]/70 hover:border-[#7C3AED]/50 shadow-[0_2px_12px_rgba(124,58,237,0.04)] hover:shadow-md transition-all flex flex-col items-center text-center">
                      <div className="w-10 h-10 rounded-xl bg-white/90 border border-[#DDD6FE] flex items-center justify-center text-[#7C3AED] mb-2 shadow-xs">
                        <Plane className="w-5 h-5" />
                      </div>
                      <h4 className="text-xs font-black text-[#6D28D9] mb-2">شحن جوي</h4>
                      <div className="flex items-center gap-1.5 bg-white/90 px-3 py-1.5 rounded-xl border border-[#DDD6FE] w-32 justify-center shadow-xs">
                        <span className="text-xs font-bold text-gray-400">%</span>
                        <input
                          type="text"
                          value={commissions.air}
                          onChange={(e) => setCommissions({ ...commissions, air: e.target.value })}
                          className="w-14 bg-transparent text-center text-xs font-black text-[#011222] font-mono focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </form>
              </div>

              {/* SECTION 2: إدارة نصوص وسياسات شروط الاستخدام */}
              <div className="bg-[#F0F6FB] rounded-3xl p-6 border border-sky-100/70 shadow-sm">
                {/* Header Dark Pill & Subtitle */}
                <div className="flex flex-col items-start mb-6 text-right">
                  <div className="bg-[#011222] text-white px-7 py-2 rounded-2xl text-xs font-black flex items-center gap-2 shadow-md shadow-[#011222]/15">
                    <span>إدارة نصوص وسياسات شروط الاستخدام</span>
                    <FileText className="w-4 h-4 text-sky-400" />
                  </div>
                  <p className="text-xs text-gray-500 font-medium mt-2">
                    يمكنك إدارة محتوى صفحات الشروط والسياسات والمساعدة
                  </p>
                </div>

                {/* Rich Text Editor Card (Full Width) */}
                <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex flex-col justify-between">
                    <div>
                      {/* Rich Text Toolbar */}
                      <PolicyToolbar
                        onFormat={(before, after, placeholder) =>
                          applyMarkdownFormat(selectedPolicyTab, before, after, placeholder)
                        }
                        onList={() => applyMarkdownList(selectedPolicyTab)}
                      />

                      {/* Formatted Textarea */}
                      <textarea
                        ref={generalTextareaRef}
                        rows="6"
                        value={policyTexts[selectedPolicyTab]}
                        onChange={(e) => {
                          const val = e.target.value
                          setPolicyTexts((prev) => ({
                            ...prev,
                            [selectedPolicyTab]: val
                          }))
                        }}
                        className="w-full bg-gray-50/50 border border-gray-200/80 rounded-xl p-4 text-xs text-[#011222] leading-relaxed focus:outline-none focus:border-[#FB8731] resize-none mb-4 text-right"
                      ></textarea>
                    </div>

                    {/* Save Changes button on bottom left */}
                    <div className="flex justify-start">
                      <button
                        type="button"
                        disabled={savingPolicy}
                        onClick={() => handleSavePolicy(selectedPolicyTab)}
                        className="bg-[#011222] hover:bg-[#02203d] disabled:opacity-60 text-white px-5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all shadow-md shadow-[#011222]/15 cursor-pointer active:scale-95"
                      >
                        <span>{savingPolicy ? 'جارٍ الحفظ...' : 'حفظ التغييرات'}</span>
                        <Download className="w-3.5 h-3.5 text-[#FB8731]" />
                      </button>
                    </div>
                </div>
              </div>

              {/* SECTION 3: إعدادات بوابات الرسائل والـ SMS و Webhooks */}
              <div className="bg-[#F0F6FB] rounded-3xl p-6 border border-sky-100/70 shadow-sm">
                {/* Header Dark Pill & Save Gateways Button */}
                <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                  <div className="bg-[#011222] text-white px-7 py-2 rounded-2xl text-xs font-black shadow-md shadow-[#011222]/15">
                    إعدادات بوابات الرسائل والـ SMS و Webhooks
                  </div>
                  <button
                    type="button"
                    disabled={savingGateways}
                    onClick={handleSaveGateways}
                    className="bg-[#011222] hover:bg-[#02203d] disabled:opacity-60 text-white px-5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all shadow-md shadow-[#011222]/15 cursor-pointer active:scale-95"
                  >
                    <span>{savingGateways ? 'جارٍ الحفظ...' : 'حفظ إعدادات البوابات'}</span>
                    <Download className="w-3.5 h-3.5 text-[#FB8731]" />
                  </button>
                </div>

                {/* 3 Cards */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  {/* 1. Emails */}
                  <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-3 pb-2 border-b border-gray-100">
                        <button
                          type="button"
                          aria-label="تفعيل أو تعطيل بوابة رسائل البريد الإلكتروني"
                          aria-pressed={gateways.emailEnabled}
                          disabled={savingGateways}
                          onClick={() => handleToggleGateway('emailEnabled')}
                          className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer disabled:opacity-60 focus:outline-none ${
                            gateways.emailEnabled ? 'bg-[#0284C7]' : 'bg-gray-300'
                          }`}
                        >
                          <span
                            className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                              gateways.emailEnabled ? '-translate-x-6' : '-translate-x-1'
                            }`}
                          ></span>
                        </button>
                        <div className="flex items-center gap-2">
                          <h3 className="text-xs font-black text-[#011222]">بوابة الرسائل (Emails)</h3>
                          <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center text-[#0284C7]">
                            <Mail className="w-4 h-4" />
                          </div>
                        </div>
                      </div>
                      <p className="text-[11px] text-gray-400 mb-4 text-right">
                        إرسال إشعارات عبر البريد الإلكتروني
                      </p>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-600 mb-1.5 text-right">
                        البريد الإلكتروني المعتمد
                      </label>
                      <input
                        type="email"
                        dir="ltr"
                        value={gateways.emailAddress}
                        onChange={(e) => setGateways({ ...gateways, emailAddress: e.target.value })}
                        className="w-full bg-gray-50/80 border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-bold text-gray-700 text-center font-mono focus:outline-none focus:border-[#FB8731]"
                      />
                    </div>
                  </div>

                  {/* 2. SMS */}
                  <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-3 pb-2 border-b border-gray-100">
                        <button
                          type="button"
                          aria-label="تفعيل أو تعطيل خدمة الرسائل النصية SMS"
                          aria-pressed={gateways.smsEnabled}
                          disabled={savingGateways}
                          onClick={() => handleToggleGateway('smsEnabled')}
                          className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer disabled:opacity-60 focus:outline-none ${
                            gateways.smsEnabled ? 'bg-[#0284C7]' : 'bg-gray-300'
                          }`}
                        >
                          <span
                            className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                              gateways.smsEnabled ? '-translate-x-6' : '-translate-x-1'
                            }`}
                          ></span>
                        </button>
                        <div className="flex items-center gap-2">
                          <h3 className="text-xs font-black text-[#011222]">خدمة الرسائل النصية (SMS)</h3>
                          <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center text-[#0284C7]">
                            <MessageSquare className="w-4 h-4" />
                          </div>
                        </div>
                      </div>
                      <p className="text-[11px] text-gray-400 mb-4 text-right">
                        إرسال إشعارات عبر الرسائل النصية
                      </p>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-600 mb-1.5 text-right">
                        المرسل
                      </label>
                      <input
                        type="text"
                        value={gateways.smsSender}
                        onChange={(e) => setGateways({ ...gateways, smsSender: e.target.value })}
                        className="w-full bg-gray-50/80 border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-bold text-gray-700 text-center focus:outline-none focus:border-[#FB8731]"
                      />
                    </div>
                  </div>

                  {/* 3. Webhooks */}
                  <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-3 pb-2 border-b border-gray-100">
                        <button
                          type="button"
                          aria-label="تفعيل أو تعطيل بوابة Webhooks"
                          aria-pressed={gateways.webhookEnabled}
                          disabled={savingGateways}
                          onClick={() => handleToggleGateway('webhookEnabled')}
                          className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer disabled:opacity-60 focus:outline-none ${
                            gateways.webhookEnabled ? 'bg-[#0284C7]' : 'bg-gray-300'
                          }`}
                        >
                          <span
                            className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                              gateways.webhookEnabled ? '-translate-x-6' : '-translate-x-1'
                            }`}
                          ></span>
                        </button>
                        <div className="flex items-center gap-2">
                          <h3 className="text-xs font-black text-[#011222]">Webhooks</h3>
                          <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center text-[#0284C7]">
                            <Webhook className="w-4 h-4" />
                          </div>
                        </div>
                      </div>
                      <p className="text-[11px] text-gray-400 mb-4 text-right">
                        إعداد Webhooks لاستقبال الإشعارات من الأنظمة الخارجية
                      </p>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-600 mb-1.5 text-right">
                        رابط Webhooks
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={gateways.webhookUrl}
                        onChange={(e) => setGateways({ ...gateways, webhookUrl: e.target.value })}
                        className="w-full bg-gray-50/80 border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-bold text-gray-700 text-center font-mono focus:outline-none focus:border-[#FB8731]"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* SECTION 4: إدارة الحسابات البنكية والآيبان المعتمدة للمنصة */}
              <div className="bg-[#F0F6FB] rounded-3xl p-6 border border-sky-100/70 shadow-sm space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="bg-[#011222] text-white px-7 py-2 rounded-2xl text-xs font-black inline-flex items-center gap-2 shadow-md shadow-[#011222]/15">
                      <Landmark className="w-4 h-4 text-[#FB8731]" />
                      <span>الحسابات البنكية والآيبان (IBAN) المعتمدة للمنصة</span>
                    </div>
                    <p className="text-xs text-gray-500 font-medium mt-2">
                      الحسابات البنكية الظاهرة للمستوردين ومزودي الخدمات في مسارات التحويل البنكي المباشر
                    </p>
                  </div>
                </div>

                {/* Add / Edit Bank Account Form */}
                <form
                  onSubmit={handleSaveBankAccount}
                  className="bg-white rounded-2xl p-5 border border-gray-100 shadow-xs space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black text-[#011222]">
                      {editingBankId ? 'تعديل بيانات الحساب البنكي' : 'إضافة حساب بنكي معتمد جديد'}
                    </h3>
                    {editingBankId && (
                      <button
                        type="button"
                        onClick={resetBankForm}
                        className="text-xs font-bold text-gray-500 hover:text-[#011222] cursor-pointer"
                      >
                        إلغاء التعديل
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
                    <div>
                      <label className="block text-[11px] font-bold text-gray-600 mb-1">اسم البنك</label>
                      <input
                        type="text"
                        required
                        value={bankForm.bankNameAr}
                        onChange={(e) => setBankForm({ ...bankForm, bankNameAr: e.target.value })}
                        placeholder="مثال: مصرف الراجحي"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#011222] focus:outline-none focus:border-[#FB8731]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-600 mb-1">اسم المستفيد</label>
                      <input
                        type="text"
                        required
                        value={bankForm.accountName}
                        onChange={(e) => setBankForm({ ...bankForm, accountName: e.target.value })}
                        placeholder="شركة ميناء للخدمات اللوجستية"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#011222] focus:outline-none focus:border-[#FB8731]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-600 mb-1">رقم الآيبان (IBAN)</label>
                      <input
                        type="text"
                        required
                        dir="ltr"
                        value={bankForm.ibanNumber}
                        onChange={(e) => setBankForm({ ...bankForm, ibanNumber: e.target.value })}
                        placeholder="SA4480000123456789012345"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-mono font-bold text-[#011222] focus:outline-none focus:border-[#FB8731]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-600 mb-1">رقم الحساب</label>
                      <input
                        type="text"
                        required
                        dir="ltr"
                        value={bankForm.accountNum}
                        onChange={(e) => setBankForm({ ...bankForm, accountNum: e.target.value })}
                        placeholder="123456789012"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-mono font-bold text-[#011222] focus:outline-none focus:border-[#FB8731]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-600 mb-1">رمز السويفت (SWIFT)</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={bankForm.swiftCode}
                        onChange={(e) => setBankForm({ ...bankForm, swiftCode: e.target.value })}
                        placeholder="RJHISARI"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-mono font-bold text-[#011222] focus:outline-none focus:border-[#FB8731]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-600 mb-1">العملة</label>
                      <select
                        value={bankForm.currency}
                        onChange={(e) => setBankForm({ ...bankForm, currency: e.target.value })}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-[#011222] focus:outline-none focus:border-[#FB8731]"
                      >
                        <option value="SAR">SAR - ريال سعودي</option>
                        <option value="USD">USD - دولار أمريكي</option>
                        <option value="EUR">EUR - يورو</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex justify-start">
                    <button
                      type="submit"
                      disabled={savingBank}
                      className="bg-[#011222] hover:bg-[#02203d] disabled:opacity-60 text-white px-5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all shadow-sm cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#FB8731]" />
                      <span>
                        {savingBank
                          ? 'جارٍ الحفظ...'
                          : editingBankId
                            ? 'تحديث الحساب البنكي'
                            : 'إضافة الحساب البنكي'}
                      </span>
                    </button>
                  </div>
                </form>

                {/* Registered Bank Accounts List */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {loadingBanks ? (
                    <div className="col-span-full bg-white rounded-2xl p-5 text-center text-xs font-bold text-gray-400">
                      جاري تحميل الحسابات البنكية...
                    </div>
                  ) : bankAccounts.length === 0 ? (
                    <div className="col-span-full bg-white rounded-2xl p-5 text-center text-xs font-bold text-gray-500">
                      لا توجد حسابات بنكية مضافة حالياً
                    </div>
                  ) : (
                    bankAccounts.map((acc) => (
                      <div
                        key={acc.id}
                        className="bg-white rounded-2xl p-4 border border-gray-100 shadow-xs flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-xs font-black text-[#011222]">{acc.bankNameAr}</h4>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  acc.isActive
                                    ? 'bg-emerald-50 text-[#009F65]'
                                    : 'bg-gray-100 text-gray-500'
                                }`}
                              >
                                {acc.isActive ? 'مفعل' : 'معطل'}
                              </span>
                            </div>
                            <p className="text-[11px] text-gray-500 font-medium mt-0.5">{acc.accountName}</p>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={`تفعيل أو تعطيل حساب ${acc.bankNameAr}`}
                              aria-pressed={Boolean(acc.isActive)}
                              disabled={savingBank}
                              onClick={() => handleToggleBankAccountActive(acc)}
                              className={`w-10 h-5 rounded-full transition-colors relative cursor-pointer disabled:opacity-60 ${
                                acc.isActive ? 'bg-[#009F65]' : 'bg-gray-300'
                              }`}
                            >
                              <span
                                className={`block w-3.5 h-3.5 rounded-full bg-white transition-transform ${
                                  acc.isActive ? '-translate-x-5' : '-translate-x-1'
                                }`}
                              />
                            </button>
                            <button
                              type="button"
                              aria-label={`تعديل حساب ${acc.bankNameAr}`}
                              onClick={() => handleEditBankAccount(acc)}
                              className="p-1.5 rounded-lg text-gray-500 hover:text-[#0284C7] hover:bg-sky-50 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`حذف حساب ${acc.bankNameAr}`}
                              disabled={savingBank}
                              onClick={() => handleDeleteBankAccount(acc)}
                              className="p-1.5 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="bg-gray-50 rounded-xl p-3 space-y-1 text-[11px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-gray-500 font-bold">IBAN:</span>
                            <span className="font-mono font-bold text-[#011222]" dir="ltr">
                              {acc.ibanNumber}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-gray-500 font-bold">رقم الحساب:</span>
                            <span className="font-mono font-bold text-gray-700" dir="ltr">
                              {acc.accountNum} ({acc.currency || 'SAR'})
                            </span>
                          </div>
                          {acc.swiftCode && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-gray-500 font-bold">SWIFT:</span>
                              <span className="font-mono font-bold text-gray-700" dir="ltr">
                                {acc.swiftCode}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
