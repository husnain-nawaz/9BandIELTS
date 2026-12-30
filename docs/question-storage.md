# IELTS question storage and packages

Open **ApexPanel → Question Storage** to browse the 14 module folders. Select a track inside a shared module. Shared files can be attached to questions for either track in that module. Files uploaded before the folder system appear under Unassigned files.

Import from All folders for a mixed-module package, or open a folder for an import limited to that module and track. An import validates every question and attachment reference before saving. New rows are drafts. A repeated question is skipped, and its existing version stays available. A reference combined with its source, module and track provides a stable import identity. Without a reference, matching question content is used.

## Package format

Use a ZIP with `questions.json` or `manifest.json` and relative paths to its media. You can also upload one JSON document alongside its loose media files. Loose attachments use file names with no subfolders. A ZIP manifest can list question objects inline or use a `path` field that points to each question's own JSON document. Up to 500 questions fit in one import.

```json
{
  "version": 1,
  "questions": [
    {
      "module": "reading-academic",
      "track": "Academic",
      "title": "Shade in urban gardens",
      "reference": "DEMO-RA-001",
      "source": "9BandIELTS",
      "category": "Urban design",
      "body": "Read the passage and answer the question.",
      "material": "Trees shade paths during the afternoon. For this reason, a garden added trees beside its busiest walkway.",
      "items": [
        {
          "type": "short",
          "prompt": "What did the garden add beside the walkway?",
          "options": [],
          "answers": ["trees"]
        }
      ],
      "attachments": ["media/garden.png"]
    }
  ]
}
```

The import template in ApexPanel includes valid module IDs and original examples. Structured items use the types `short`, `single`, `multiple`, `matching`, `tfng` and `ynng` where supported by the module. The original JSON for each imported question is available to admins from the question editor, including fields the current practice player does not render. Attach each audio, video, image or PDF by file name. An unreferenced file is reported and can be added through that module's media upload.

## Optional local package tool

Run the local tool on a JSON export and its media folder.

```powershell
node tools/prepare-question-packages.mjs C:\IELTS-Download\questions.json C:\IELTS-Download\packages
```

The tool builds separate ZIPs by module and track and splits larger sets into import-sized batches. It reads files you already have and writes ZIPs locally. The site and ApexPanel importer run independently of this tool.

## Storage

Questions, original import JSON, attachment links and media metadata are stored in 9BandIELTS `_QB`. Actual media is saved to the existing Hostinger `IELTS-QUESTION_BANK/<module>/<track>/` directory. The track directory is `academic`, `general` or `shared`. The public practice API reads the published questions and their local files.
