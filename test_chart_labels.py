"""Check chart labels and release dates without modifying downloads."""
from pathlib import Path
import sys
import unittest

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from build import parse, release_date


def chart(title, genre):
    fields = ['#PLAYER 1', '#ARTIST Test', '#TITLE '+title, '#GENRE '+genre,
              '#BPM 136', '#RANK 3', '#TOTAL 200', '#PLAYLEVEL 9', '#DIFFICULTY 5']
    lanes = [f'#001{suffix}:01' for suffix in ('11','12','13','14','15','16','18','19')]
    return '\r\n'.join(fields+lanes+['']).encode('cp932')


class ReleaseDates(unittest.TestCase):
    def test_valid_calendar_date(self):
        self.assertEqual(release_date('2024-02-29').isoformat(), '2024-02-29')
        self.assertLess(release_date('2025-12-31'), release_date('2026-01-01'))

    def test_missing_ambiguous_or_invalid_dates(self):
        for value in (None, '', 20261227, '20261227', '2026-W52-7', '2026-02-29',
                      '2026-1-2', '2026-12-27T00:00:00Z'):
            with self.subTest(value=value), self.assertRaises(ValueError):
                release_date(value)


class ChartLabels(unittest.TestCase):
    def test_numbered_series_keeps_original_spelling(self):
        for label in ('32Lunatic', '24Another', '32MANIAQ'):
            title = f'Track -{label}-'
            row = parse(chart(title, 'instrumental'))
            self.assertEqual((row['song'], row['diff'], row['title']), ('Track', label, title))

    def test_ordinary_dashed_title_stays_in_song(self):
        row = parse(chart('Track -vocal ver-', 'Dance -32another-'))
        self.assertEqual((row['song'], row['diff']), ('Track -vocal ver-', '32another'))

    def test_title_label_has_priority(self):
        row = parse(chart('Track [Stage-2]', 'Dance -Mix-'))
        self.assertEqual((row['song'], row['diff'], row['genre']), ('Track', 'Stage-2', 'Dance -Mix-'))

    def test_genre_label_leaves_title_intact(self):
        for label in ('32another', '32maniac', 'Live-Edit'):
            with self.subTest(label=label):
                genre = f'fantastical synth beat -{label}-'
                row = parse(chart('Track "Extended"', genre))
                self.assertEqual(row['song'], row['title'])
                self.assertEqual(row['title'], 'Track "Extended"')
                self.assertEqual(row['genre'], genre)
                self.assertEqual(row['diff'], label)

    def test_regular_genre_has_no_implicit_label(self):
        for genre in ('Digital-J-Pop', 'Dance --', 'Rhythm -Unfinished'):
            with self.subTest(genre=genre), self.assertRaisesRegex(AssertionError, 'No chart label'):
                parse(chart('Track', genre))


if __name__ == '__main__':
    unittest.main()
