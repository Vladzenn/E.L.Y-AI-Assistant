using System.Diagnostics;

namespace Ely;

static class LocalFileLink
{
    public static ProcessStartInfo Resolve(string path)
    {
        if (path.Length < 3 || !char.IsAsciiLetter(path[0]) || path[1] != ':' ||
            path[2] is not ('\\' or '/') || path.IndexOf(':', 2) >= 0 ||
            path.Contains('"') || path.Any(char.IsControl))
            throw new ArgumentException("Choose a file on a local Windows drive.");

        path = Path.GetFullPath(path);
        bool folder = Directory.Exists(path);
        if (!folder && !File.Exists(path))
            throw new FileNotFoundException($"File or folder not found: {path}");

        // A chat link must never run a program, script or shortcut. Reveal
        // unrecognized formats in Explorer so the user can choose an app.
        if (folder || Path.GetExtension(path).ToLowerInvariant() is
            ".html" or ".htm" or ".pdf" or ".txt" or ".md" or ".rtf" or ".csv" or ".json" or
            ".doc" or ".docx" or ".xls" or ".xlsx" or ".ppt" or ".pptx" or ".odt" or ".ods" or ".odp" or
            ".svg" or ".tif" or ".tiff" or ".ico" or ".heic" or ".zip" or ".7z" or ".rar" or
            ".mp3" or ".wav" or ".flac" or ".ogg" or ".m4a" or ".mp4" or ".mov" or ".mkv" or ".webm")
            return new ProcessStartInfo(path) { UseShellExecute = true, Verb = "open" };

        return new ProcessStartInfo(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows),
            "explorer.exe"), $"/select,\"{path}\"");
    }
}
