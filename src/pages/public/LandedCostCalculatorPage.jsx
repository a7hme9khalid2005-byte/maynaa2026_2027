import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../../components/common/Navbar'
import Footer from '../../components/common/Footer'
import api from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import { formatArabicCount } from '../../utils/formatters'
import {
  Calculator,
  DollarSign,
  Ship,
  ShieldCheck,
  Percent,
  RotateCcw,
  Clock,
  Trash2,
  CheckCircle,
  TrendingUp,
  AlertCircle
} from 'lucide-react'

const LOCAL_CALC_HISTORY_KEY = 'meynaa_calc_history_v1'
const LOCAL_QTY_MAP_KEY = 'meynaa_calc_qty_map_v1'

const readLocalHistory = () => {
  try {
    const raw = localStorage.getItem(LOCAL_CALC_HISTORY_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const writeLocalHistory = (items) => {
  try {
    localStorage.setItem(LOCAL_CALC_HISTORY_KEY, JSON.stringify(items.slice(0, 20)))
  } catch {
    // ignore storage quota errors
  }
}

const readSavedQtyMap = () => {
  try {
    const raw = localStorage.getItem(LOCAL_QTY_MAP_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

const saveQtyForId = (id, qty) => {
  if (!id) return
  try {
    const map = readSavedQtyMap()
    map[id] = qty
    localStorage.setItem(LOCAL_QTY_MAP_KEY, JSON.stringify(map))
  } catch {
    // ignore
  }
}

// الفئات الجمركية الشائعة
const CUSTOMS_PRESETS = [
  { label: 'معفي جمركياً (0%)', value: 0 },
  { label: 'سلع غذائية وأساسية (5%)', value: 5 },
  { label: 'مواد بناء وإلكترونيات (10%)', value: 10 },
  { label: 'بضائع مصنعة واستهلاكية (15%)', value: 15 },
  { label: 'سلع كمالية وفاخرة (20%)', value: 20 },
]

export default function LandedCostCalculatorPage() {
  const { user } = useAuth() || {}
  const [currency, setCurrency] = useState('USD')
  const [itemDescription, setItemDescription] = useState('')
  const [goodsValue, setGoodsValue] = useState('')
  const [quantity, setQuantity] = useState('1000')
  const [freightCost, setFreightCost] = useState('')
  const [insuranceCost, setInsuranceCost] = useState('')
  const [customsRate, setCustomsRate] = useState(5)
  const [portHandlingFee, setPortHandlingFee] = useState('')
  const [clearanceFee, setClearanceFee] = useState('')
  const vatRate = 15

  const [loading, setLoading] = useState(false)
  const [calculationResult, setCalculationResult] = useState(null)
  const [history, setHistory] = useState([])
  const [localHistory, setLocalHistory] = useState(() => readLocalHistory())
  const [successToast, setSuccessToast] = useState('')
  const [errorToast, setErrorToast] = useState('')
  const displayedHistory = user ? history : localHistory

  useEffect(() => {
    if (!user) return
    let isMounted = true
    api.get('/calculator/history')
      .then((res) => {
        if (isMounted && Array.isArray(res?.data)) {
          const qtyMap = readSavedQtyMap()
          setHistory(
            res.data.map((item) => ({
              ...item,
              quantity: item.quantity || qtyMap[item.id] || 1,
            }))
          )
        }
      })
      .catch(() => {})
    return () => {
      isMounted = false
    }
  }, [user])

  const fetchHistory = async () => {
    if (!user) {
      setLocalHistory(readLocalHistory())
      return
    }
    try {
      const res = await api.get('/calculator/history')
      if (Array.isArray(res?.data)) {
        const qtyMap = readSavedQtyMap()
        setHistory(
          res.data.map((item) => ({
            ...item,
            quantity: item.quantity || qtyMap[item.id] || 1,
          }))
        )
      }
    } catch {
      // ignore
    }
  }

  // تنفيذ الحساب التفاعلي وحفظه في MongoDB أو محلياً للزوار
  const handleCalculate = async (e) => {
    if (e) e.preventDefault()
    setErrorToast('')
    setSuccessToast('')

    const gVal = parseFloat(goodsValue) || 0
    const fCost = parseFloat(freightCost) || 0
    const iCost = parseFloat(insuranceCost) || 0
    const cRate = parseFloat(customsRate) || 0
    const pFee = parseFloat(portHandlingFee) || 0
    const clFee = parseFloat(clearanceFee) || 0
    const vRate = parseFloat(vatRate) || 15
    const qty = Math.max(1, parseInt(quantity, 10) || 1)

    if (gVal <= 0) {
      setErrorToast('يرجى إدخال قيمة البضاعة (FOB) بشكل صحيح')
      return
    }

    const computeLocalResult = () => {
      const cif = gVal + fCost + iCost
      const duty = cif * (cRate / 100)
      const base = cif + duty + pFee + clFee
      const vat = base * (vRate / 100)
      const total = base + vat
      return {
        goodsValue: gVal,
        freightCost: fCost,
        insuranceCost: iCost,
        cifValue: parseFloat(cif.toFixed(2)),
        customsRate: cRate,
        customsDuty: parseFloat(duty.toFixed(2)),
        portHandlingFee: pFee,
        clearanceFee: clFee,
        vatRate: vRate,
        vatAmount: parseFloat(vat.toFixed(2)),
        totalLandedCost: parseFloat(total.toFixed(2)),
        currency,
        quantity: qty,
        unitLandedCost: (total / qty).toFixed(2),
        itemDescription: itemDescription.trim() || 'شحنة بضائع تجارية',
      }
    }

    setLoading(true)
    try {
      const res = await api.post('/calculator/calculate', {
        itemDescription: itemDescription.trim() || 'شحنة بضائع تجارية',
        goodsValue: gVal,
        freightCost: fCost,
        insuranceCost: iCost,
        customsRate: cRate,
        portHandlingFee: pFee,
        clearanceFee: clFee,
        vatRate: vRate,
        quantity: qty,
        currency,
        saveToDb: Boolean(user),
      })

      if (res?.data?.calculation) {
        const calc = res.data.calculation
        const unitLanded = (Number(calc.totalLandedCost || 0) / qty).toFixed(2)
        const resultWithQty = {
          ...calc,
          quantity: qty,
          unitLandedCost: unitLanded,
        }
        setCalculationResult(resultWithQty)

        if (user) {
          if (calc.id) saveQtyForId(calc.id, qty)
          setSuccessToast('تم حساب التكلفة وحفظها بنجاح في قاعدة البيانات!')
          fetchHistory()
        } else {
          const localEntry = {
            ...resultWithQty,
            id: `local-${Date.now()}`,
            createdAt: new Date().toISOString(),
          }
          const updatedLocal = [localEntry, ...readLocalHistory()].slice(0, 20)
          writeLocalHistory(updatedLocal)
          setLocalHistory(updatedLocal)
          setSuccessToast('تم الحفظ محلياً مؤقتاً — سجّل الدخول للمزامنة')
        }
        setTimeout(() => setSuccessToast(''), 4000)
        return
      }
      throw new Error('Unexpected calculator response')
    } catch {
      const localResult = computeLocalResult()
      setCalculationResult(localResult)
      const localEntry = {
        ...localResult,
        id: `local-${Date.now()}`,
        createdAt: new Date().toISOString(),
      }
      const updatedLocal = [localEntry, ...readLocalHistory()].slice(0, 20)
      writeLocalHistory(updatedLocal)
      setLocalHistory(updatedLocal)
      setSuccessToast('تم الحفظ محلياً مؤقتاً — سجّل الدخول للمزامنة')
      setTimeout(() => setSuccessToast(''), 4000)
    } finally {
      setLoading(false)
    }
  }

  const handleReset = () => {
    setGoodsValue('')
    setFreightCost('')
    setInsuranceCost('')
    setPortHandlingFee('')
    setClearanceFee('')
    setCustomsRate(5)
    setItemDescription('')
    setCalculationResult(null)
  }

  const handleDeleteHistory = async (id) => {
    if (!user || String(id).startsWith('local-')) {
      const remaining = readLocalHistory().filter((item) => item.id !== id)
      writeLocalHistory(remaining)
      setLocalHistory(remaining)
      setSuccessToast('تم حذف السجل المحلي بنجاح')
      setTimeout(() => setSuccessToast(''), 3000)
      return
    }
    try {
      await api.delete(`/calculator/${id}`)
      setHistory((prev) => prev.filter((item) => item.id !== id))
      setSuccessToast('تم حذف السجل بنجاح')
      setTimeout(() => setSuccessToast(''), 3000)
    } catch {
      setErrorToast('فشل حذف السجل')
    }
  }

  const loadHistoryItem = (item) => {
    const qtyMap = readSavedQtyMap()
    const itemQty = Math.max(1, Number(item.quantity || qtyMap[item.id] || 1))
    setGoodsValue(item.goodsValue)
    setFreightCost(item.freightCost)
    setInsuranceCost(item.insuranceCost || '')
    setCustomsRate(item.customsRate)
    setPortHandlingFee(item.portHandlingFee || '')
    setClearanceFee(item.clearanceFee || '')
    setQuantity(String(itemQty))
    setCurrency(item.currency || 'USD')
    setItemDescription(item.itemDescription || '')
    setCalculationResult({
      ...item,
      quantity: itemQty,
      unitLandedCost: (Number(item.totalLandedCost || 0) / itemQty).toFixed(2),
    })
    window.scrollTo({ top: 350, behavior: 'smooth' })
  }

  const currSymbol = currency === 'USD' ? '$' : currency === 'SAR' ? 'ر.س' : currency === 'AED' ? 'د.إ' : currency === 'EUR' ? '€' : 'د.أ'

  return (
    <div className="min-h-screen font-almarai bg-[#F0F3F8] text-[#011222]" dir="rtl">
      <Navbar />

      {/* Hero Header matching Meynaa standard */}
      <section className="relative bg-[#011222] text-white pt-36 pb-20 px-4 md:px-8 overflow-hidden select-none">
        {/* Background glow and motifs */}
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-[#FB8731]/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-[#009F65]/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-6xl mx-auto relative z-10 text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FB8731]/20 border border-[#FB8731]/40 text-[#FB8731] text-xs font-bold shadow-xs">
            <Calculator className="w-4 h-4" />
            <span>أداة الذكاء اللوجستي الحصري للمستوردين والتجار</span>
          </div>

          <h1 className="text-3xl md:text-5xl font-black tracking-tight leading-tight">
            حاسبة تكلفة البضائع الواصلة <span className="text-[#FB8731]">(Landed Cost)</span>
          </h1>

          <p className="text-white/80 text-sm md:text-base max-w-3xl mx-auto leading-relaxed">
            احسب بدقة متناهية تكلفة استيراد الشحنات شاملة قيمة البضاعة (FOB)، الشحن الدولي، التأمين،
            التعريفات الجمركية، رسوم المناولة بالموانئ، وضريبة القيمة المضافة، مع حفظ مباشر لسجلاتك في قاعدة البيانات.
          </p>
        </div>
      </section>

      {/* Toast Notifications */}
      {successToast && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-50 bg-[#E6F9F0] border border-[#009F65]/30 text-[#009F65] px-6 py-3 rounded-2xl shadow-xl flex items-center gap-2 font-bold text-sm animate-fade-in">
          <CheckCircle className="w-5 h-5 text-[#009F65]" />
          <span>{successToast}</span>
        </div>
      )}
      {errorToast && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-50 bg-red-50 border border-red-300 text-red-700 px-6 py-3 rounded-2xl shadow-xl flex items-center gap-2 font-bold text-sm animate-fade-in">
          <AlertCircle className="w-5 h-5 text-red-500" />
          <span>{errorToast}</span>
        </div>
      )}

      {/* Main Content Area */}
      <main className="max-w-6xl mx-auto px-4 md:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Right Form: Input Parameters */}
          <div className="lg:col-span-7 min-w-0 bg-white rounded-3xl p-5 sm:p-6 md:p-8 shadow-sm border border-gray-100 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-[#FFF4EB] border border-[#FB8731]/30 flex items-center justify-center text-[#FB8731] shrink-0">
                  <Calculator className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-black text-[#011222]">بيانات الشحنة والتكاليف</h2>
                  <p className="text-xs text-gray-500">أدخل الأرقام لاحتساب التكلفة الفعلية الواصلة للمستودع</p>
                </div>
              </div>

              {/* Currency Selector */}
              <div className="flex flex-wrap items-center gap-1.5 bg-[#F0F3F8] p-1 rounded-xl shrink-0">
                {['USD', 'SAR', 'AED', 'EUR'].map((curr) => (
                  <button
                    key={curr}
                    type="button"
                    onClick={() => setCurrency(curr)}
                    className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer shrink-0 ${
                      currency === curr ? 'bg-[#011222] text-white' : 'text-gray-600 hover:text-black'
                    }`}
                  >
                    {curr}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleCalculate} className="space-y-5">
              {/* Item Description */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  وصف الشحنة أو البضاعة (اختياري)
                </label>
                <input
                  type="text"
                  value={itemDescription}
                  onChange={(e) => setItemDescription(e.target.value)}
                  placeholder="مثال: حاوية ألواح شمسية 40 قدم، قطع غيار سيارات..."
                  className="w-full bg-[#F8FAFC] border border-gray-200 focus:border-[#FB8731] rounded-2xl px-4 py-3 text-sm text-[#011222] focus:outline-none transition-all"
                />
              </div>

              {/* FOB Value & Quantity */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1.5 flex items-center justify-between">
                    <span>قيمة البضاعة في بلد المصدر (FOB) *</span>
                    <span className="text-[11px] text-[#FB8731] font-semibold">{currency}</span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="any"
                      required
                      min="1"
                      value={goodsValue}
                      onChange={(e) => setGoodsValue(e.target.value)}
                      placeholder="مثال: 50000"
                      className="w-full bg-[#F8FAFC] border border-gray-200 focus:border-[#FB8731] rounded-2xl pr-10 pl-4 py-3 text-sm text-[#011222] focus:outline-none transition-all font-mono"
                    />
                    <DollarSign className="w-4 h-4 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1.5">
                    الكمية الإجمالية للوحدات (لحساب تكلفة القطعة)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder="مثال: 1000"
                    className="w-full bg-[#F8FAFC] border border-gray-200 focus:border-[#FB8731] rounded-2xl px-4 py-3 text-sm text-[#011222] focus:outline-none transition-all font-mono"
                  />
                </div>
              </div>

              {/* Freight & Insurance */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1.5 flex items-center justify-between">
                    <span>أجور الشحن الدولي (بحري/جوي/بري) *</span>
                    <span className="text-[11px] text-gray-500 font-semibold">{currency}</span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={freightCost}
                      onChange={(e) => setFreightCost(e.target.value)}
                      placeholder="مثال: 4500"
                      className="w-full bg-[#F8FAFC] border border-gray-200 focus:border-[#FB8731] rounded-2xl pr-10 pl-4 py-3 text-sm text-[#011222] focus:outline-none transition-all font-mono"
                    />
                    <Ship className="w-4 h-4 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1.5 flex items-center justify-between">
                    <span>قسط التأمين على الشحنة (Insurance)</span>
                    <span className="text-[11px] text-gray-500 font-semibold">{currency}</span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={insuranceCost}
                      onChange={(e) => setInsuranceCost(e.target.value)}
                      placeholder="مثال: 350"
                      className="w-full bg-[#F8FAFC] border border-gray-200 focus:border-[#FB8731] rounded-2xl pr-10 pl-4 py-3 text-sm text-[#011222] focus:outline-none transition-all font-mono"
                    />
                    <ShieldCheck className="w-4 h-4 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  </div>
                </div>
              </div>

              {/* Customs Tariff Selection */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-2">
                  التعرفة الجمركية الرسمية (% من قيمة التكلفة والتأمين والشحن CIF)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-2">
                  {CUSTOMS_PRESETS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => setCustomsRate(preset.value)}
                      className={`p-2.5 rounded-xl border text-xs font-bold text-center transition-all cursor-pointer ${
                        customsRate === preset.value
                          ? 'border-[#FB8731] bg-[#FFF4EB] text-[#FB8731] shadow-xs'
                          : 'border-gray-200 hover:border-gray-300 text-gray-600 bg-white'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-gray-500 font-semibold">أو نسبة مخصصة:</span>
                  <div className="relative w-28">
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      value={customsRate}
                      onChange={(e) => setCustomsRate(parseFloat(e.target.value) || 0)}
                      className="w-full bg-[#F8FAFC] border border-gray-200 focus:border-[#FB8731] rounded-xl pr-8 pl-2 py-1.5 text-xs font-mono font-bold"
                    />
                    <Percent className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
                  </div>
                </div>
              </div>

              {/* Port Charges & Customs Broker Fees */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1.5 flex items-center justify-between">
                    <span>رسوم الموانئ والمناولة الأرضية (THC)</span>
                    <span className="text-[11px] text-gray-500 font-semibold">{currency}</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={portHandlingFee}
                    onChange={(e) => setPortHandlingFee(e.target.value)}
                    placeholder="مثال: 300"
                    className="w-full bg-[#F8FAFC] border border-gray-200 focus:border-[#FB8731] rounded-2xl px-4 py-3 text-sm text-[#011222] focus:outline-none transition-all font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1.5 flex items-center justify-between">
                    <span>أتعاب التخليص الجمركي والأذونات</span>
                    <span className="text-[11px] text-gray-500 font-semibold">{currency}</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={clearanceFee}
                    onChange={(e) => setClearanceFee(e.target.value)}
                    placeholder="مثال: 250"
                    className="w-full bg-[#F8FAFC] border border-gray-200 focus:border-[#FB8731] rounded-2xl px-4 py-3 text-sm text-[#011222] focus:outline-none transition-all font-mono"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-3 pt-3">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 bg-[#FB8731] hover:bg-[#E06F1B] disabled:opacity-50 text-white py-3.5 rounded-2xl font-black text-sm shadow-md shadow-orange-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <Calculator className="w-5 h-5" />
                  <span>{loading ? 'جارٍ احتساب التكلفة...' : 'احسب التكلفة الواصلة واحفظها'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className="px-4 py-3.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-2xl font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="إعادة التعيين"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>مسح</span>
                </button>
              </div>
            </form>
          </div>

          {/* Left Side: Real-Time Results & Summary Breakdown */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-gray-100 space-y-6">
              <div className="flex items-center justify-between border-b border-gray-100 pb-4">
                <h3 className="text-base font-black text-[#011222]">ملخص تفاصيل التكلفة الواصلة</h3>
                <span className="text-xs px-2.5 py-1 rounded-full bg-[#E6F9F0] text-[#009F65] font-bold">
                  {calculationResult ? 'حسبة دقيقة' : 'بانتظار البيانات'}
                </span>
              </div>

              {calculationResult ? (
                <div className="space-y-4">
                  {/* Big Total Box */}
                  <div className="bg-gradient-to-br from-[#011222] to-[#0A2647] text-white p-6 rounded-2xl shadow-lg relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-[#FB8731]/20 rounded-full blur-2xl pointer-events-none" />
                    <span className="text-white/70 text-xs font-bold block mb-1">
                      إجمالي التكلفة الواصلة (Landed Cost):
                    </span>
                    <div className="text-3xl font-black text-[#FB8731] font-mono tracking-tight">
                      {calculationResult.totalLandedCost.toLocaleString()} {currSymbol}
                    </div>

                    <div className="mt-4 pt-4 border-t border-white/10 flex items-center justify-between text-xs">
                      <span className="text-white/80">تكلفة القطعة الواصلة:</span>
                      <span className="font-bold text-[#009F65] bg-[#009F65]/20 px-2.5 py-0.5 rounded-md font-mono text-sm">
                        {calculationResult.unitLandedCost} {currSymbol} / قطعة
                      </span>
                    </div>
                  </div>

                  {/* Breakdown Table */}
                  <div className="space-y-2.5 text-xs divide-y divide-gray-100 font-medium">
                    <div className="flex items-center justify-between pt-2">
                      <span className="text-gray-600">1. قيمة البضاعة الأساسية (FOB):</span>
                      <span className="font-bold font-mono text-[#011222]">
                        {calculationResult.goodsValue.toLocaleString()} {currSymbol}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <span className="text-gray-600">2. أجور الشحن الدولي:</span>
                      <span className="font-bold font-mono text-[#011222]">
                        {calculationResult.freightCost.toLocaleString()} {currSymbol}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <span className="text-gray-600">3. التأمين البحري/الجوي:</span>
                      <span className="font-bold font-mono text-[#011222]">
                        {calculationResult.insuranceCost.toLocaleString()} {currSymbol}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-2 font-bold bg-[#F8FAFC] p-2 rounded-lg">
                      <span className="text-[#011222]">قيمة التكلفة والتأمين والشحن الإجمالية (CIF Value):</span>
                      <span className="font-mono text-[#FB8731]">
                        {calculationResult.cifValue.toLocaleString()} {currSymbol}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <span className="text-gray-600">
                        4. الرسوم الجمركية ({calculationResult.customsRate}%):
                      </span>
                      <span className="font-bold font-mono text-[#011222]">
                        {calculationResult.customsDuty.toLocaleString()} {currSymbol}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <span className="text-gray-600">5. رسوم الميناء والمناولة:</span>
                      <span className="font-bold font-mono text-[#011222]">
                        {calculationResult.portHandlingFee.toLocaleString()} {currSymbol}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <span className="text-gray-600">6. أتعاب التخليص الجمركي:</span>
                      <span className="font-bold font-mono text-[#011222]">
                        {calculationResult.clearanceFee.toLocaleString()} {currSymbol}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <span className="text-gray-600">
                        7. ضريبة القيمة المضافة ({calculationResult.vatRate}% VAT):
                      </span>
                      <span className="font-bold font-mono text-[#011222]">
                        {calculationResult.vatAmount.toLocaleString()} {currSymbol}
                      </span>
                    </div>
                  </div>

                  {/* Pro Tip */}
                  <div className="bg-[#FFF4EB] border border-[#FB8731]/30 p-3.5 rounded-2xl flex items-start gap-2.5 text-xs text-[#011222] leading-relaxed">
                    <TrendingUp className="w-4 h-4 text-[#FB8731] shrink-0 mt-0.5" />
                    <span>
                      <strong>نصيحة ميناء اللوجستية:</strong> تتيح لك المنصة طلب عروض أسعار منافسة (RFQ)
                      من كبرى شركات الشحن والمخلصين المعتمدين لتقليص تكاليف الشحن والمناولة بنسبة تصل إلى 25%.
                    </span>
                  </div>
                </div>
              ) : (
                <div className="text-center py-12 space-y-3 text-gray-400">
                  <Calculator className="w-12 h-12 mx-auto text-gray-300 stroke-[1.2]" />
                  <p className="text-xs">أدخل تكاليف الشحنة واضغط على زر الحساب لعرض التفاصيل الواصلة</p>
                </div>
              )}
            </div>

            {/* Link to RFQ */}
            <div className="bg-gradient-to-r from-[#FB8731] to-[#E06F1B] text-white p-6 rounded-3xl shadow-md flex items-center justify-between gap-4">
              <div className="space-y-1">
                <h4 className="font-black text-sm">هل تبحث عن أقل تكلفة شحن حقيقية؟</h4>
                <p className="text-xs text-white/90">اطرح طلب عرض سعر الآن وتلقَّ عروضاً حية ومنافسة</p>
              </div>
              <Link
                to="/importer/rfq"
                className="px-4 py-2 bg-white text-[#FB8731] hover:bg-gray-50 rounded-xl text-xs font-black shrink-0 transition-colors shadow-xs"
              >
                طرح طلب RFQ
              </Link>
            </div>
          </div>
        </div>

        {/* Previous History Section (Saved Calculations in MongoDB or localStorage) */}
        {displayedHistory.length > 0 && (
          <section className="mt-12 bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-gray-100 space-y-6">
            <div className="flex items-center justify-between border-b border-gray-100 pb-4">
              <div className="flex items-center gap-3">
                <Clock className="w-5 h-5 text-[#FB8731]" />
                <h3 className="text-lg font-black text-[#011222]">
                  {user ? 'سجل حساباتك المحفوظة في قاعدة البيانات' : 'سجل حساباتك المحفوظة محلياً (مؤقتاً)'}
                </h3>
              </div>
              <span className="text-xs text-gray-500 font-bold">
                {formatArabicCount(displayedHistory.length, {
                  zero: '0 حسابات محفوظة',
                  one: 'حساب واحد محفوظ',
                  two: 'حسابان محفوظان',
                  few: 'حسابات محفوظة',
                  many: 'حساباً محفوظاً',
                })}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-gray-100 text-gray-400 font-bold">
                    <th className="pb-3 pr-2">وصف الشحنة</th>
                    <th className="pb-3">القيمة الأساسية (FOB)</th>
                    <th className="pb-3">الشحن والتأمين</th>
                    <th className="pb-3">الجمارك والضرائب</th>
                    <th className="pb-3">التكلفة الواصلة الإجمالية</th>
                    <th className="pb-3">تاريخ الحسبة</th>
                    <th className="pb-3 pl-2 text-center">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-medium">
                  {displayedHistory.map((item) => (
                    <tr key={item.id} className="hover:bg-gray-50/60 transition-colors">
                      <td className="py-3.5 pr-2 font-bold text-[#011222]">
                        {item.itemDescription || 'شحنة بضائع'}
                      </td>
                      <td className="py-3.5 font-mono text-gray-700">
                        {item.goodsValue?.toLocaleString()} {item.currency}
                      </td>
                      <td className="py-3.5 font-mono text-gray-700">
                        {((item.freightCost || 0) + (item.insuranceCost || 0)).toLocaleString()} {item.currency}
                      </td>
                      <td className="py-3.5 font-mono text-gray-700">
                        {((item.customsDuty || 0) + (item.vatAmount || 0)).toLocaleString()} {item.currency}
                      </td>
                      <td className="py-3.5 font-mono font-black text-[#FB8731]">
                        {item.totalLandedCost?.toLocaleString()} {item.currency}
                      </td>
                      <td className="py-3.5 text-gray-400">
                        {new Date(item.createdAt).toLocaleDateString('ar-SA')}
                      </td>
                      <td className="py-3.5 pl-2 text-center space-x-2 space-x-reverse">
                        <button
                          type="button"
                          onClick={() => loadHistoryItem(item)}
                          className="px-2.5 py-1 rounded-lg bg-[#EBF5FE] text-[#0284C7] font-bold hover:bg-[#D9EDFD] transition-colors cursor-pointer"
                        >
                          استعادة
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteHistory(item.id)}
                          className="p-1 rounded-lg text-red-500 hover:bg-red-50 transition-colors cursor-pointer inline-block align-middle"
                          title="حذف الحسبة"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  )
}
