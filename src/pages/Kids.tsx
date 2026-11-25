import { useState } from 'react';
import { useQuran } from '@/context/QuranContext';
import { 
  Star, 
  Trophy, 
  Heart, 
  Sparkles,
  Check,
  RotateCcw,
  PartyPopper,
  Lightbulb
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import AppLogo from '@/components/app-logo';
import PageInfoPanel from '@/components/page-info-panel';

// Matching Game Component
function MatchingGame({ onComplete, onScore }: { onComplete: () => void, onScore: (score: number) => void }) {
  const [selectedVerse, setSelectedVerse] = useState<number | null>(null);
  const [matched, setMatched] = useState<number[]>([]);
  const [attempts, setAttempts] = useState(0);
  
  const pairs = [
    { verse: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', surah: 1, surahName: 'الفاتحة' },
    { verse: 'قُلْ هُوَ اللَّهُ أَحَدٌ', surah: 112, surahName: 'الإخلاص' },
    { verse: 'قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ', surah: 113, surahName: 'الفلق' },
    { verse: 'قُلْ أَعُوذُ بِرَبِّ النَّاسِ', surah: 114, surahName: 'الناس' },
  ];

  const handleVerseClick = (index: number) => {
    if (selectedVerse === null) {
      setSelectedVerse(index);
    }
  };

  const handleSurahClick = (surahNum: number) => {
    if (selectedVerse !== null) {
      setAttempts(prev => prev + 1);
      
      if (pairs[selectedVerse].surah === surahNum) {
        setMatched(prev => [...prev, selectedVerse]);
        setSelectedVerse(null);
        
        if (matched.length + 1 === pairs.length) {
          const score = Math.max(100 - attempts * 10, 20);
          onScore(score);
          setTimeout(onComplete, 1000);
        }
      } else {
        setTimeout(() => {
          setSelectedVerse(null);
        }, 1000);
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <p className="text-lg mb-4">وصل الآية بسورتها الصحيحة!</p>
        <div className={`h-2 rounded-full ${matched.length === pairs.length ? 'bg-emerald-500' : 'bg-slate-200'}`}>
          <div 
            className="h-full bg-emerald-500 rounded-full transition-all"
            style={{ width: `${(matched.length / pairs.length) * 100}%` }}
          />
        </div>
      </div>
      
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
        <div className="space-y-3">
          <h3 className="font-bold text-center">الآيات</h3>
          {pairs.map((pair, index) => (
            <Button
              key={index}
              variant={matched.includes(index) ? 'default' : selectedVerse === index ? 'default' : 'outline'}
              className={`w-full h-auto py-3 sm:py-4 text-right ${
                matched.includes(index) ? 'bg-emerald-500' : ''
              }`}
              onClick={() => handleVerseClick(index)}
              disabled={matched.includes(index) || selectedVerse !== null}
            >
              <p className="font-arabic text-base sm:text-lg">{pair.verse}</p>
            </Button>
          ))}
        </div>
        
        <div className="space-y-3">
          <h3 className="font-bold text-center">السور</h3>
          {pairs.map((pair, index) => (
            <Button
              key={index}
              variant={matched.includes(index) ? 'default' : 'outline'}
              className={`w-full ${matched.includes(index) ? 'bg-emerald-500' : ''}`}
              onClick={() => handleSurahClick(pair.surah)}
              disabled={matched.includes(index)}
            >
              {pair.surahName}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}

// Ordering Game Component
function OrderingGame({ onComplete, onScore }: { onComplete: () => void, onScore: (score: number) => void }) {
  const [items, setItems] = useState([
    { id: 1, name: 'الفاتحة', order: 1 },
    { id: 2, name: 'البقرة', order: 2 },
    { id: 3, name: 'آل عمران', order: 3 },
    { id: 4, name: 'النساء', order: 4 },
  ].sort(() => Math.random() - 0.5));
  
  const [selected, setSelected] = useState<number | null>(null);

  const handleSwap = (index: number) => {
    if (selected === null) {
      setSelected(index);
    } else if (selected !== index) {
      const newItems = [...items];
      [newItems[selected], newItems[index]] = [newItems[index], newItems[selected]];
      setItems(newItems);
      setSelected(null);
      
      // Check if correct
      const isCorrect = newItems.every((item, i) => item.order === i + 1);
      if (isCorrect) {
        onScore(100);
        setTimeout(onComplete, 1000);
      }
    }
  };

  return (
    <div className="space-y-6">
      <p className="text-lg text-center">رتب السور حسب ترتيبها في المصحف!</p>
      
      <div className="space-y-3">
        {items.map((item, index) => (
          <Button
            key={item.id}
            variant={selected === index ? 'default' : 'outline'}
            className={`w-full py-6 text-lg ${
              item.order === index + 1 ? 'border-emerald-500 border-2' : ''
            }`}
            onClick={() => handleSwap(index)}
          >
            <span className="mr-4">{index + 1}.</span>
            {item.name}
            {item.order === index + 1 && <Check className="w-5 h-5 mr-auto text-emerald-500" />}
          </Button>
        ))}
      </div>
    </div>
  );
}

// Completion Game Component
function CompletionGame({ onComplete, onScore }: { onComplete: () => void, onScore: (score: number) => void }) {
  const [currentQ, setCurrentQ] = useState(0);
  const [score, setScore] = useState(0);
  
  const questions = [
    {
      verse: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
      options: ['الفاتحة', 'البقرة', 'الإخلاص', 'الفلق'],
      correct: 0
    },
    {
      verse: 'قُلْ هُوَ اللَّهُ أَحَدٌ',
      options: ['الفاتحة', 'الإخلاص', 'الفلق', 'الناس'],
      correct: 1
    },
    {
      verse: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
      options: ['البقرة', 'الفاتحة', 'آل عمران', 'النساء'],
      correct: 1
    }
  ];

  const handleAnswer = (index: number) => {
    if (index === questions[currentQ].correct) {
      setScore(prev => prev + 1);
    }
    
    if (currentQ < questions.length - 1) {
      setCurrentQ(prev => prev + 1);
    } else {
      const finalScore = Math.round((score / questions.length) * 100);
      onScore(finalScore);
      setTimeout(onComplete, 1000);
    }
  };

  return (
    <div className="space-y-6">
      <div className={`h-2 rounded-full bg-slate-200`}>
        <div 
          className="h-full bg-emerald-500 rounded-full transition-all"
          style={{ width: `${(currentQ / questions.length) * 100}%` }}
        />
      </div>
      
      <div className="text-center">
        <p className="text-sm text-slate-500 mb-2">السؤال {currentQ + 1} من {questions.length}</p>
        <p className="text-2xl font-arabic mb-6">{questions[currentQ].verse}</p>
        <p className="text-lg mb-4">ما هي السورة؟</p>
      </div>
      
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {questions[currentQ].options.map((option, index) => (
          <Button
            key={index}
            variant="outline"
            className="h-auto py-4 text-lg"
            onClick={() => handleAnswer(index)}
          >
            {option}
          </Button>
        ))}
      </div>
    </div>
  );
}

export default function Kids() {
  const { darkMode, addPoints, userProgress } = useQuran();
  const [activeGame, setActiveGame] = useState<string | null>(null);
  const [gameScore, setGameScore] = useState(0);
  const [showReward, setShowReward] = useState(false);
  const [totalScore, setTotalScore] = useState(0);

  const handleGameComplete = () => {
    setShowReward(true);
    addPoints(gameScore);
    setTotalScore(prev => prev + gameScore);
  };

  const handleScore = (score: number) => {
    setGameScore(score);
  };

  const resetGame = () => {
    setActiveGame(null);
    setGameScore(0);
    setShowReward(false);
  };
  const kidsInfoStats = [
    { label: 'نقاط الجلسة', value: totalScore },
    { label: 'نقاط الحساب', value: userProgress.points },
    { label: 'الاستمرارية', value: `${userProgress.streak} يوم` },
    { label: 'الألعاب المتاحة', value: 4 }
  ];

  return (
    <div className={`app-page-shell transition-colors duration-300 ${darkMode ? 'bg-slate-900 text-white' : 'bg-gradient-to-br from-pink-50 to-purple-50 text-slate-800'}`}>
      {/* Header */}
      <header className={`sticky top-0 z-[55] border-b backdrop-blur-xl shadow-sm ${darkMode ? 'bg-slate-900/78 border-slate-700' : 'bg-white/78 border-pink-200'}`}>
        <div className="max-w-4xl mx-auto px-3 sm:px-4 py-2.5 sm:py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <AppLogo size="md" className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl" />
              <div>
                <h1 className="text-base sm:text-xl font-bold bg-gradient-to-r from-pink-600 to-purple-600 bg-clip-text text-transparent">
                  مصحف الأطفال
                </h1>
                <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  ألعاب تعليمية ممتعة للقرآن
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-2 sm:gap-3">
              <div className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full ${darkMode ? 'bg-slate-800' : 'bg-pink-100'}`}>
                <Trophy className="w-5 h-5 text-amber-500" />
                <span className="font-bold">{totalScore}</span>
              </div>
              
              <div className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full ${darkMode ? 'bg-slate-800' : 'bg-purple-100'}`}>
                <Star className="w-5 h-5 text-purple-500" />
                <span className="font-bold">{userProgress.points}</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="app-page-main max-w-4xl mx-auto px-3 sm:px-4 py-4 sm:py-6">
        {!activeGame ? (
          <>
            <PageInfoPanel
              darkMode={darkMode}
              accent="rose"
              className="mb-6"
              title="معلومات صفحة الأطفال"
              description="أنشطة تفاعلية تساعد الطفل على ربط الآيات بالسور وحفظ الترتيب بطريقة مبسطة."
              tips={[
                'ابدأ باللعبة السهلة ثم انتقل تدريجيًا للمستويات الأعلى.',
                'كرّر نفس اللعبة أكثر من مرة لرفع التثبيت.',
                'تابع نقاط الجلسة كتحفيز بدون ضغط على الطفل.'
              ]}
              stats={kidsInfoStats}
            />

            {/* Welcome Banner */}
            <Card className={`mb-6 overflow-hidden ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-pink-200'}`}>
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 opacity-90" />
                <div className="relative p-8 text-white text-center">
                  <PartyPopper className="w-16 h-16 mx-auto mb-4" />
                  <h2 className="text-3xl font-bold mb-2">مرحباً بك في مصحف الأطفال!</h2>
                  <p className="text-lg opacity-90">تعلم القرآن بطريقة ممتعة ومسلية</p>
                </div>
              </div>
            </Card>

            {/* Games Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Matching Game */}
              <Card 
                className={`cursor-pointer transition-all hover:scale-105 ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-pink-200'}`}
                onClick={() => setActiveGame('matching')}
              >
                <CardContent className="p-6">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center">
                      <Heart className="w-8 h-8 text-white" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold mb-1">توصيل الآيات</h3>
                      <p className={`text-sm ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                        وصل الآية بسورتها الصحيحة
                      </p>
                      <Badge className="mt-2 bg-green-500">سهل</Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Ordering Game */}
              <Card 
                className={`cursor-pointer transition-all hover:scale-105 ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-pink-200'}`}
                onClick={() => setActiveGame('ordering')}
              >
                <CardContent className="p-6">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center">
                      <Sparkles className="w-8 h-8 text-white" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold mb-1">ترتيب السور</h3>
                      <p className={`text-sm ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                        رتب السور حسب ترتيبها
                      </p>
                      <Badge className="mt-2 bg-yellow-500">متوسط</Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Completion Game */}
              <Card 
                className={`cursor-pointer transition-all hover:scale-105 ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-pink-200'}`}
                onClick={() => setActiveGame('completion')}
              >
                <CardContent className="p-6">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-400 to-pink-500 flex items-center justify-center">
                      <Lightbulb className="w-8 h-8 text-white" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold mb-1">اكمل الآية</h3>
                      <p className={`text-sm ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                        خمن السورة من الآية
                      </p>
                      <Badge className="mt-2 bg-yellow-500">متوسط</Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Memorization Challenge */}
              <Card 
                className={`cursor-pointer transition-all hover:scale-105 ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-pink-200'}`}
                onClick={() => setActiveGame('memorization')}
              >
                <CardContent className="p-6">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center">
                      <Star className="w-8 h-8 text-white" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold mb-1">تحدي الحفظ</h3>
                      <p className={`text-sm ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                        احفظ الآية في وقت محدد
                      </p>
                      <Badge className="mt-2 bg-red-500">صعب</Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Tips for Kids */}
            <Card className={`mt-6 ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-gradient-to-br from-yellow-50 to-amber-50 border-yellow-200'}`}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Lightbulb className="w-5 h-5 text-amber-500" />
                  نصائح للتعلم
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className={`space-y-2 ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-500 mt-1" />
                    <span>استمع للآية عدة مرات قبل محاولة حفظها</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-500 mt-1" />
                    <span>كرر الآية بصوت مسموع</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-500 mt-1" />
                    <span>افهم معنى الآية لتسهيل حفظها</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-500 mt-1" />
                    <span>راجع ما حفظته يومياً</span>
                  </li>
                </ul>
              </CardContent>
            </Card>
          </>
        ) : (
          /* Active Game */
          <Card className={`${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-pink-200'}`}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>
                  {activeGame === 'matching' && 'توصيل الآيات'}
                  {activeGame === 'ordering' && 'ترتيب السور'}
                  {activeGame === 'completion' && 'اكمل الآية'}
                  {activeGame === 'memorization' && 'تحدي الحفظ'}
                </CardTitle>
                <Button variant="outline" size="sm" onClick={resetGame}>
                  <RotateCcw className="w-4 h-4 mr-1" />
                  إعادة
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {activeGame === 'matching' && (
                <MatchingGame onComplete={handleGameComplete} onScore={handleScore} />
              )}
              {activeGame === 'ordering' && (
                <OrderingGame onComplete={handleGameComplete} onScore={handleScore} />
              )}
              {activeGame === 'completion' && (
                <CompletionGame onComplete={handleGameComplete} onScore={handleScore} />
              )}
            </CardContent>
          </Card>
        )}

        {/* Reward Dialog */}
        <Dialog open={showReward} onOpenChange={setShowReward}>
          <DialogContent className="text-center">
            <DialogHeader>
              <DialogTitle className="text-3xl">
                <PartyPopper className="w-16 h-16 mx-auto mb-4 text-amber-500" />
                أحسنت!
              </DialogTitle>
            </DialogHeader>
            <div className="py-6">
              <p className="text-xl mb-4">لقد أكملت اللعبة بنجاح!</p>
              <div className="flex items-center justify-center gap-4">
                <Badge className="text-lg px-4 py-2 bg-amber-500">
                  <Star className="w-5 h-5 mr-2" />
                  +{gameScore} نقطة
                </Badge>
              </div>
            </div>
            <Button onClick={resetGame} className="w-full bg-gradient-to-r from-pink-500 to-purple-500">
              العب مرة أخرى
            </Button>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
}
