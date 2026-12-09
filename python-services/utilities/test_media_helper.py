import unittest

from utilities.media_helper import classify_mime_type, compute_sha256_hex, sanitize_filename


class MediaHelperTests(unittest.TestCase):
    def test_sanitize_filename_strips_traversal(self) -> None:
        self.assertEqual(sanitize_filename("../../my photo!.jpg"), "my_photo_.jpg")
        self.assertEqual(sanitize_filename(".."), "upload.bin")

    def test_classify_mime_type(self) -> None:
        self.assertEqual(classify_mime_type("sunset.jpg"), "image")
        self.assertEqual(classify_mime_type("clip.mp4"), "video")
        self.assertEqual(classify_mime_type("notes.txt"), "other")

    def test_compute_sha256_hex(self) -> None:
        digest = compute_sha256_hex(b"our-private-universe")
        self.assertEqual(len(digest), 64)


if __name__ == "__main__":
    unittest.main()
