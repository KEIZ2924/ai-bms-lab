"""Cover label placement without modifying any downloadable chart."""
from pathlib import Path
import sys
import unittest

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from build import parse


def chart(title, genre):
    fields = ['#PLAYER 1', '#ARTIST Test', '#TITLE '+title, '#GENRE '+genre,
              '#BPM 136', '#RANK 3', '#TOTAL 200', '#PLAYLEVEL 9', '#DIFFICULTY 5']
    lanes = [f'#001{suffix}:01' for suffix in ('11','12','13','14','15','16','18','19')]
    return '\r\n'.join(fields+lanes+['']).encode('cp932')


class ChartLabels(unittest.TestCase):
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
