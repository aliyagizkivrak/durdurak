# Durdurak

Her gün bir İstanbul durağı: metro, tramvay, füniküler, teleferik, Marmaray ya da Metrobüs. Kartına 6 binişlik abonman yüklenir, her tahmin bir biniş düşer; gizemli durağa en az aktarmayla ulaşmaya çalışırsın.

Her tahmin altı şeyi karşılaştırır: hat, tür, ilçe, açılış yılı, günlük yolcu ve mesafe (km ve yön).

## Çalıştırma

Sunucu gerekmez; statik bir site. Yerelde denemek için:

```
python3 -m http.server 8000
```

ve tarayıcıda `http://localhost:8000`.

Testler (Node 18+):

```
node test.js
```

## Dosyalar

| Dosya | Ne işe yarar |
|---|---|
| `index.html`, `style.css`, `app.js` | Sayfa |
| `engine.js` | Oyun mantığı: günlük cevap, karşılaştırma, arama, paylaşım metni. DOM kullanmaz; testler de bunu çalıştırır |
| `data.js` | Üretilmiş veri (elle düzenlenmez) |
| `data/base.json` | İstasyonlar, ilçeler, yıllar ve ilçe komşulukları (ara çıktı) |
| `tools/build_stations.py` | `base.json`'ı üretir |
| `tools/years.py` | Her durağın açılış yılı ve kaynakları |
| `tools/build_data.py` | `data.js`'i üretir; İBB yolcu CSV'si verilirse yolcu sütununu doldurur |
| `fonts/` | Barlow Condensed ve JetBrains Mono (SIL OFL 1.1) |

## Veriyi güncellemek

```
pip install shapely
python3 tools/build_stations.py <rotadle>/net.json <istanbul-districts.json> data/base.json
python3 tools/build_data.py data/base.json <rotadle>/net.json <istanbul-districts.json> data.js [yolcu.csv ...]
node test.js
```

- `net.json`: Rotadle'nin ağ verisi (OpenStreetMap türevi). Yeni bir hat Rotadle'ye girince burada da yeniden üretmek yeterli; açılış tarihi olan hatlar (`opens`) o günden itibaren oyuna girer.
- `istanbul-districts.json`: [ozanyerli/istanbul-districts-geojson](https://github.com/ozanyerli/istanbul-districts-geojson) (39 ilçe sınırı). Gebze, Darıca ve Çayırova'daki beş Marmaray durağının ilçesi betikte elle yazılı.
- Yolcu CSV'si: İBB Açık Veri, [Raylı Sistemler İstasyon Bazlı Yolcu ve Yolculuk Sayıları](https://data.ibb.gov.tr/dataset/rayli-sistemler-istasyon-bazli-yolcu-ve-yolculuk-sayilari) (İBB Açık Veri Lisansı). Şu anki `data.js` 2025 dosyasından üretildi.
  - Sayı, günlük ortalama geçiş (`passage_cnt`): her giriş ve hat için, istasyonun veride göründüğü günlerin ortalaması; aynı istasyonun bütün hatları ve girişleri toplanır.
  - Veride Marmaray, M11 ve T6 (TCDD), Tünel (F2) de var. Metrobüs, F3, T2'nin durakları, TF1 Taşkışla ve 2026'da açılan duraklar yok; bunlarda “—” görünür. Metrobüsü de olan istasyonlarda sayı yalnızca raylı kısmı içerir.
  - İstasyon adları girişlere bölünmüş ("Yenikapı Kuzey", "Sirkeci-3"); eşleştirme `tools/build_data.py` içindeki `CSV_LINES` ve `ALIAS` tablolarıyla yapılır. Betik eşleşmeyen satırları listeler.
  - İlçe: İBB'nin `town` alanı, istasyon o ilçenin sınırına 300 m'den yakınsa sınır haritasının yerine geçer (sınırdaki istasyonlar). Daha uzaktaysa veri hatası sayılır; 2025 dosyasında örneğin bütün T5 durakları Fatih yazılı.
- Açılış yılı, durağın kendi açılışıdır (Kurtköy 2022). Birden çok hattı olan istasyonda en erken yıl alınır. Marmaray durakları modern açılışlarını alır (2013 ya da 2019). Kaynaklar `tools/years.py` başında.

## Günlük cevap

`engine.js` içindeki `SEED` ve `EPOCH` (No.001'in tarihi) değişirse geçmiş ve gelecek bütün günlerin cevabı değişir. Cevaplar EPOCH'tan başlayarak sırayla seçilir: o gün açık olan ve bu turda henüz sorulmamış istasyonlardan biri. Bütün istasyonlar sorulunca yeni tur başlar. Yeni hat eklemek geçmiş günleri değiştirmez, çünkü yeni durak açılış gününden önce seçilemez.

Yayına alırken `EPOCH`'u yayın günü yapmak istersen yayından önce değiştir ve `test.js`'teki No.001 beklentisini güncelle.

## Lisans

Kod MIT. Ağ verisi © OpenStreetMap katkıcıları (ODbL). Yazı tipleri SIL Open Font License 1.1.
