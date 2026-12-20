using System.Text.Json;

namespace Ely;

sealed partial class Desktop
{
    string SuggestionOptOut=>Path.Combine(home,"google-suggestions.disabled");
    bool GoogleEnabled=>!privateMode && !File.Exists(SuggestionOptOut);
    void SetGoogleEnabled(bool enabled){
        if(privateMode)return;
        if(enabled)File.Delete(SuggestionOptOut);
        else File.WriteAllText(SuggestionOptOut,"disabled");
    }

    static readonly System.Net.Http.HttpClient suggestions=new(new System.Net.Http.HttpClientHandler{
        UseCookies=false,AllowAutoRedirect=false
    }){Timeout=TimeSpan.FromSeconds(3),MaxResponseContentBufferSize=65536};

    static bool SearchPhrase(string term)=>term.Length is >=3 and <=80 &&
        term.All(c=>char.IsLetter(c)||c==' '||c=='-'||c=='\'') &&
        term.Any(char.IsLetter) && term.Split(' ').All(word=>word.Length<=24) &&
        !term.Equals("localhost",StringComparison.OrdinalIgnoreCase);

    async Task<string[]> GoogleSuggestions(string term){
        if(!GoogleEnabled || !SearchPhrase(term))return [];
        var endpoint="https://suggestqueries.google.com/complete/search?client=firefox&q="+Uri.EscapeDataString(term);
        try{
            using var doc=JsonDocument.Parse(await suggestions.GetByteArrayAsync(endpoint));
            if(!GoogleEnabled || doc.RootElement.ValueKind!=JsonValueKind.Array || doc.RootElement.GetArrayLength()<2 ||
               doc.RootElement[1].ValueKind!=JsonValueKind.Array)return [];
            return doc.RootElement[1].EnumerateArray().Where(e=>e.ValueKind==JsonValueKind.String)
                .Select(e=>e.GetString()!).Where(s=>s.Length is >0 and <=160).Distinct().Take(4).ToArray();
        }catch(Exception ex) when(ex is System.Net.Http.HttpRequestException or OperationCanceledException or JsonException){
            return [];
        }
    }
}
