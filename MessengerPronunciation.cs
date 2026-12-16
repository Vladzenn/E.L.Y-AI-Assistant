using System.Text.Json;
using System.Text.RegularExpressions;

namespace Ely;

static class MessengerPronunciation
{
    static readonly Lazy<HashSet<string>> Words=new(Load);
    static HashSet<string> Load()
    {
        var words=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var root=Path.Combine(AppContext.BaseDirectory,@"kokoro\env\Lib\site-packages\misaki\data");
        foreach(var file in new[]{"us_gold.json","us_silver.json"}){
            try{
                using var stream=File.OpenRead(Path.Combine(root,file));
                using var doc=JsonDocument.Parse(stream);
                foreach(var pair in doc.RootElement.EnumerateObject())words.Add(pair.Name);
            } catch(Exception e) when(e is IOException or UnauthorizedAccessException or JsonException) {}
        }
        return words;
    }

    // Split before the onset of the next vowel. Preserve digraphs and vowel pairs.
    static readonly Regex Boundary=new(@"(?<=[aeiou])([^aeiou]*?)(ng|ch|sh|th|ph|br|pr|tr|dr|gr|kr|pl|kl|bl|[^aeiou])(?=[aeiou])",RegexOptions.CultureInvariant);
    static readonly Regex Token=new(@"https?://\S+|[\w.'’+-]+@[\w.-]+|(?<![\w'’])[a-zA-Z]{4,48}(?![\w'’])",RegexOptions.CultureInvariant);
    public static string Read(string text)
    {
        var words=Words.Value;
        if(words.Count==0)return text;
        return Token.Replace(text,m=>{
            var word=m.Value;
            if(word.Contains('@')||word.Contains(':')||words.Contains(word)||word.All(char.IsUpper))return word;
            var parts=Boundary.Replace(word.ToLowerInvariant(),"$1 $2");
            return parts.Contains(' ')?parts:word;
        });
    }
}
