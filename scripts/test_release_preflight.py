from contextlib import ExitStack
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import release_preflight as release


class ReleasePreflightTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.addCleanup(os.chdir, os.getcwd())
        os.chdir(directory.name)
        stack = ExitStack()
        self.addCleanup(stack.close)
        stack.enter_context(patch.dict(os.environ, {
            "DRY_RUN": "true",
            "VERSION": "1.2.3",
            "GITHUB_REPOSITORY": "owner/repo",
            "GITHUB_REF": "refs/heads/main",
            "CI_WORKFLOWS": "ci.yml",
            "GITHUB_OUTPUT": "output",
        }, clear=True))
        self.head = "a" * 40
        stack.enter_context(patch.object(release, "git", return_value=self.head))
        self.api = stack.enter_context(patch.object(release, "api"))
        for filename in ("CHANGELOG.md", "SDK_CHANGELOG.md"):
            Path(filename).write_text("## 1.2.3 - 2026-10-12\n- Fix\n")
        self.manifest(".")
        self.manifest("packages/core")
        self.manifest("packages/react")

    def manifest(self, path, version="1.2.3"):
        Path(path).mkdir(parents=True, exist_ok=True)
        Path(path, "package.json").write_text(json.dumps({"version": version}))

    def checks(self, event):
        self.api.side_effect = [
            {"protected": True},
            {"workflow_runs": [{"head_sha": self.head, "event": event, "conclusion": "success"}]},
        ]

    def test_mismatched_app_version_fails_before_network(self):
        self.manifest(".", "1.2.2")
        with self.assertRaisesRegex(ValueError, "package.json version"):
            release.main()
        self.api.assert_not_called()

    def test_both_sdk_versions_must_match(self):
        for path in ("packages/core", "packages/react"):
            with self.subTest(path=path):
                self.manifest(path, "1.2.2")
                with self.assertRaisesRegex(ValueError, "SDK package versions"):
                    release.main(sdk=True)
                self.api.assert_not_called()
                self.manifest(path)

    def test_sdk_uses_its_own_tag_and_notes(self):
        self.checks("push")
        os.environ["VERSION"] = "sdk-v1.2.3"
        Path("SDK_CHANGELOG.md").write_text("## 1.2.3 - 2026-10-12\n- SDK fix\n")
        self.manifest(".", "0.0.1")
        release.main(sdk=True)
        self.assertIn("tag=sdk-v1.2.3", Path("output").read_text().splitlines())
        self.assertEqual(Path("release-notes.md").read_text(), "- SDK fix\n")

    def test_notes_require_unique_dated_nonempty_section(self):
        notes = "## 1.2.3 - 2026-10-12\n\n- Fix\n\n## 1.2.2 - 2026-10-11\n- Old\n"
        self.assertEqual(release.notes_for(notes, "1.2.3"), "- Fix\n")
        for text in (
            "## 1.2.3 - Unreleased\n- Fix",
            "## 1.2.3 - 2026-10-12\n",
            "## 1.2.3 - 2026-10-12\n- Fix\n## 1.2.3 - 2026-10-12\n- Duplicate",
        ):
            with self.assertRaises(ValueError):
                release.notes_for(text, "1.2.3")

    def test_pull_request_checks_cannot_satisfy_push_gate(self):
        self.checks("pull_request")
        with self.assertRaisesRegex(ValueError, "no green push"):
            release.main()


if __name__ == "__main__":
    unittest.main()
