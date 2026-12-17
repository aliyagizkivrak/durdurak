"""Opening year of every stop, per line (the stop's own opening, not the line's).

Sources (read Dec 2026): English Wikipedia line articles (M1, M2, M3, M4, M5, M7, M8, M9, M11, T1, T4, T5, T6,
Metrobus, F3, F4); metro.istanbul history page; Daily Sabah (20 Feb 2024) for T1 sections; İETT (Avcılar–Beylikdüzü
19 Jul 2012). Marmaray: the five tunnel-section stations 2013, the rest of Gebze–Halkalı 2019 (modern opening, not
the old suburban line). F2 Tünel 1875. Lines not listed below use DEFAULT for every stop.
"""
DEFAULT = {'M6': 2015, 'M8': 2023, 'M12': 2026, 'T2': 1990, 'T6': 2024, 'F1': 2006, 'F2': 1875, 'F3': 2017,
           'F4': 2022, 'TF1': 1993, 'TF2': 2006}

def _y(year, names):
    return {n: year for n in names.split('|')}

BY_LINE = {
    'M1A': {**_y(1989, 'Aksaray|Emniyet-Fatih|Topkapı Ulubatlı|Bayrampaşa-Maltepe|Sağmalcılar|Kocatepe'),
            **_y(1994, 'Otogar|Terazidere|Davutpaşa-YTÜ|Merter|Zeytinburnu|İncirli'),
            **_y(1995, 'Ataköy-Şirinevler|Yenibosna'), 'Bahçelievler': 1999,
            **_y(2002, 'DTM-İstanbul Fuar Merkezi|Atatürk Havalimanı'), 'Yenikapı': 2014},
    'M1B': {**_y(1989, 'Aksaray|Emniyet-Fatih|Topkapı Ulubatlı|Bayrampaşa-Maltepe|Sağmalcılar|Kocatepe|Esenler'),
            'Otogar': 1994, **_y(2013, 'Menderes|Üçyüzlü|Bağcılar Meydan|Kirazlı'), 'Yenikapı': 2014},
    'M2': {**_y(2000, 'Taksim|Osmanbey|Mecidiyeköy|Gayrettepe|Levent|4. Levent'),
           **_y(2009, 'Şişhane|Sanayi Mahallesi|İTÜ-Ayazağa|Atatürk Oto Sanayi'),
           **_y(2010, 'Darüşşafaka|Seyrantepe'), 'Hacıosman': 2011, **_y(2014, 'Haliç|Vezneciler|Yenikapı')},
    'M3': {**_y(2013, 'Kirazlı|Yenimahalle|Mahmutbey|İSTOÇ|İkitelli Sanayi|Turgut Özal|Siteler|Başak Konutları|Metrokent'),
           **_y(2023, 'Onurkent|Şehir Hastanesi|Toplu Konutlar|Kayaşehir'),
           **_y(2024, 'Molla Gürani|İlkyuva|Haznedar|İncirli|Özgürlük Meydanı|Bakırköy Sahil'), 'Yıldıztepe': 2025},
    'M4': {**_y(2012, 'Kadıköy|Acıbadem|Ünalan|Göztepe|Yenisahra|Kozyatağı|Bostancı|Küçükyalı|Maltepe|Huzurevi|Gülsuyu|'
                      'Esenkent|Hastane Adliye|Soğanlık|Kartal'), 'Ayrılık Çeşmesi': 2013,
           **_y(2016, 'Yakacık-Adnan Kahveci|Pendik|Tavşantepe'),
           **_y(2022, 'Fevzi Çakmak-Hastane|Yayalar-Şeyhli|Kurtköy|Sabiha Gökçen Havalimanı')},
    'M5': {**_y(2017, 'Üsküdar|Fıstıkağacı|Bağlarbaşı|Altunizade|Kısıklı|Bulgurlu|Ümraniye|Çarşı|Yamanevler'),
           **_y(2018, 'Çakmak|Ihlamurkuyu|Altınşehir|İmam Hatip Lisesi|Dudullu|Necip Fazıl|Çekmeköy'),
           **_y(2024, 'Meclis|Sarıgazi|Sancaktepe|Samandıra Merkez'),
           **_y(2026, 'Sancaktepe Şehir Hastanesi|Veysel Karani|Hasanpaşa|Sultanbeyli')},
    'M7': {**_y(2023, 'Yıldız|Fulya')},           # rest: Mecidiyeköy–Mahmutbey 2020
    'M9': {**_y(2013, 'Olimpiyat|Ziya Gökalp|İkitelli Sanayi'), **_y(2021, 'MASKO|Bahariye')},   # rest 2024
    'M11': {**_y(2023, 'Kağıthane|Hasdal|Kemerburgaz|Göktürk|İhsaniye|İstanbul Havalimanı|Kargo Terminali'),
            **_y(2024, 'Gayrettepe|Taşoluk|Arnavutköy Hastane'),
            **_y(2026, 'İbn Haldun Üniversitesi|Kayaşehir|Olimpiyat|Halkalı Stadı|Halkalı')},
    'T1': {'Kabataş': 2006, **_y(2005, 'Fındıklı-MSÜ|Tophane|Karaköy'), 'Eminönü': 1996,
           **_y(1992, 'Sirkeci|Gülhane|Sultanahmet|Çemberlitaş|Beyazıt-Kapalıçarşı|Laleli-Üniversite|Aksaray|Yusufpaşa|'
                      'Haseki|Fındıkzade|Çapa-Şehremini|Pazartekke|Topkapı'),
           **_y(1994, 'Cevizlibağ|Merkez Efendi|Seyitnizam-Akşemsettin|Mithatpaşa|Zeytinburnu')},   # rest (to Bağcılar) 2006
    'T4': {**_y(2009, 'Topkapı|Fetihkapı|Vatan')},  # rest 2007
    'T5': {**_y(2023, 'Eminönü|Küçükpazar')},        # rest 2021
    'Marmaray': {**_y(2013, 'Ayrılık Çeşmesi|Üsküdar|Sirkeci|Yenikapı|Kazlıçeşme')},  # rest 2019
    'Metrobüs': {**_y(2007, 'Topkapı|Cevizlibağ|Merter|Zeytinburnu|İncirli|Bahçelievler|Ataköy-Şirinevler|Yenibosna|'
                            'Sefaköy|Beşyol|Florya|Cennet Mahallesi|Küçükçekmece|İBB Sosyal Tesisler|Şükrübey|Avcılar Merkez'),
                 **_y(2008, 'Bayrampaşa-Maltepe|Edirnekapı|Ayvansaray Eyüpsultan|Halıcıoğlu|Okmeydanı|Darülaceze-Perpa|'
                            'Okmeydanı Hastane|Çağlayan|Mecidiyeköy|Zincirlikuyu'),
                 **_y(2009, '15 Temmuz Şehitler Köprüsü|Burhaniye|Altunizade|Acıbadem|Uzunçayır|Fikirtepe|Söğütlüçeşme')},
}
REST = {'M7': 2020, 'M9': 2024, 'T1': 2006, 'T4': 2007, 'T5': 2021, 'Marmaray': 2019, 'Metrobüs': 2012}

def year(line, station):
    if line in DEFAULT:
        return DEFAULT[line]
    y = BY_LINE.get(line, {}).get(station)
    if y is None:
        if line not in REST:
            raise KeyError(f'no opening year for {station} on {line}')
        y = REST[line]
    return y
