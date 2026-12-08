# FizikLab 5

Tek panelde 5 fizik simülasyonu modülü. Statik site: derleme yok, GitHub Pages ile doğrudan yayınlanır.

| # | Modül | İçerik |
|---|-------|--------|
| 1 | Ezici Laboratuvarı | Yerçekimsiz arenada endüstriyel ezici makineler; ezilen top çoğalır, arena dolunca patlar |
| 2 | Mermer Döngüsü | Parabolik zıplayan toplarla şekil döngüleri |
| 3 | Bölünme Atölyesi | Yerçekimli ezici/bölücü makineler |
| 4 | Video Stüdyosu | Hazır programlar + renk savaşı, 1080×1920 video kaydı |
| 5 | Fizik Deney Lab | Makara, serbest düşme, kütle karşılaştırma deneyleri |

## Yayınlama (GitHub Pages)

1. Repo → **Settings → Pages**
2. Source: **Deploy from a branch**
3. Branch: `main`, klasör: `/ (root)` → **Save**

## Yerel çalıştırma

```sh
npx serve .        # veya: python3 -m http.server
```

## Test

```sh
node test/sim.test.mjs
```

Her makineyi 90 sn çalıştırır; NaN, arena dışına kaçma ve top iç içe geçmesini (< 0.6r) kontrol eder.

## Kısayollar

`Space` durdur/başlat · `R` sıfırla · `N` yeni seed · `M` ses · `F` tam ekran · `1-5` modül
