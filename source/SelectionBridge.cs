using System;using System.IO;using System.Linq;using System.Text;using System.Security.Cryptography;using System.Collections.Generic;using Autodesk.Navisworks.Api;
namespace MMTools.AccViewLink {
 public sealed class ElementRef {public int[] path;public string guid,signature,sourceKey,externalId,name,category,property;public bool identifier;public string[] identities;}
 public sealed class ElementQuery {public string sourceKey,externalId,category,property;public bool identifier;public string[] identities;}
 public sealed class FindSelectionRequest {public ElementQuery[] items;}
 public sealed class SelectionPacket {public ElementRef[] items;public string revision;}
 public static class SelectionBridge {
  public static string Hash(string s){using(var sha=SHA256.Create())return BitConverter.ToString(sha.ComputeHash(Encoding.UTF8.GetBytes(s??""))).Replace("-","").ToLowerInvariant();}
  static string PathKey(string s){return (s??"").Trim().ToUpperInvariant();}
  public static string DocumentKey(Document d){if(d==null||d.IsClear)return "";return Hash(PathKey(d.FileName)+"|"+String.Join("|",d.Models.Select(m=>PathKey(m.FileName)).OrderBy(x=>x)));}
  static string Stamp(string p){try{var f=new FileInfo(p);return f.Exists?f.Length+":"+f.LastWriteTimeUtc.Ticks:"missing";}catch{return "unavailable";}}
  static Document revisionDocument;static string cachedRevision;
  static Document indexedDocument;static string indexedRevision;static Dictionary<string,List<ModelItem>> identityIndex;
  public static void Invalidate(){revisionDocument=null;cachedRevision=null;indexedDocument=null;identityIndex=null;}
  static string[] Identities(ModelItem item){
   var categories=item.PropertyCategories.ToArray();var own=categories.Where(c=>c.Name=="LcRevitData_Element"||c.Name=="revit_element_properties").ToArray();
   // Revit also exposes parameter/level and Symbol identities on the same item.
   // They identify referenced objects, not the selected instance.
   var candidates=own.Length>0?own:categories.Where(c=>c.Name!="Symbol"&&c.Name!="LcRevitData_Parameter"&&!c.DisplayName.ToLowerInvariant().Contains("type")).ToArray();
   var result=new HashSet<string>(StringComparer.Ordinal);foreach(var c in candidates)foreach(var p in c.Properties){
    string n=p.DisplayName.Replace(" ","").Replace("_","").ToLowerInvariant(),internalName=p.Name.Replace(" ","").Replace("_","").ToLowerInvariant();
    string kind=n=="ifcguid"||n=="globalid"||internalName=="ifcguid"||internalName=="globalid"?"ifc:":n=="uniqueid"||internalName=="uniqueid"?"uid:":null;
    if(kind==null||(!p.Value.IsDisplayString&&!p.Value.IsIdentifierString))continue;string value=(p.Value.IsIdentifierString?p.Value.ToIdentifierString():p.Value.ToDisplayString()).Trim();if(value.Length>=20&&value.Length<=128)result.Add(kind+(kind=="uid:"?value.ToLowerInvariant():value));
   }return result.ToArray();
  }
  static ModelItem SelectionOwner(ModelItem item){for(var p=item;p!=null;p=p.Parent)if(Identities(p).Length>0)return p;return item;}
  static List<ModelItem> FindIdentity(Document d,string key){string rev=Revision(d);if(identityIndex==null||indexedDocument!=d||indexedRevision!=rev){identityIndex=new Dictionary<string,List<ModelItem>>(StringComparer.Ordinal);indexedDocument=d;indexedRevision=rev;}
   List<ModelItem> cached;if(identityIndex.TryGetValue(key,out cached))return cached;bool ifc=key.StartsWith("ifc:");string value=key.Substring(4);var matches=new HashSet<ModelItem>();
   // Prefer the native Revit property index. Enumerate all matches to retain duplicate detection.
   var direct=new Search();direct.Selection.SelectAll();
   foreach(var variant in new[]{VariantData.FromDisplayString(value),VariantData.FromIdentifierString(value)}){
    var condition=SearchCondition.HasPropertyByName(ifc?"LcRevitData_Element":"revit_element_properties",ifc?"lcldrevit_parameter_-1019000":"UniqueId").EqualValue(variant);
    if(!ifc)condition=condition.IgnoreStringValueCase();direct.SearchConditions.Add(condition.StartGroup());
   }
   foreach(var item in direct.FindAll(d,false))if(Identities(item).Contains(key))matches.Add(item);
   if(matches.Count>0){cached=matches.ToList();if(identityIndex.Count>4096)identityIndex.Clear();identityIndex[key]=cached;return cached;}
   var search=new Search();search.Selection.SelectAll();
   foreach(var variant in new[]{VariantData.FromDisplayString(value),VariantData.FromIdentifierString(value)}){
    if(ifc)search.SearchConditions.Add(SearchCondition.HasPropertyByName("LcRevitData_Element","lcldrevit_parameter_-1019000").EqualValue(variant).StartGroup());
    else search.SearchConditions.Add(SearchCondition.HasPropertyByName("revit_element_properties","UniqueId").EqualValue(variant).IgnoreStringValueCase().StartGroup());
    foreach(string category in new[]{"Element","Item","IFC","IFC Properties","Identity Data"})foreach(string property in ifc?new[]{"IfcGUID","IFC GUID","GlobalId","Global ID"}:new[]{"UniqueId","Unique ID","Unique Id"}){
     var condition=SearchCondition.HasPropertyByDisplayName(category,property).EqualValue(variant);if(!ifc)condition=condition.IgnoreStringValueCase();search.SearchConditions.Add(condition.StartGroup());
    }
   }
   foreach(var item in search.FindAll(d,false))if(Identities(item).Contains(key))matches.Add(item);
   cached=matches.ToList();if(identityIndex.Count>4096)identityIndex.Clear();identityIndex[key]=cached;return cached;
  }
  public static string Revision(Document d){if(d==revisionDocument&&cachedRevision!=null)return cachedRevision;revisionDocument=d;cachedRevision=ComputeRevision(d);return cachedRevision;}
  static string ComputeRevision(Document d){if(d==null||d.IsClear)return "";return Hash(DocumentKey(d)+"|"+Stamp(d.FileName)+"|"+String.Join("|",d.Models.Select(m=>PathKey(m.FileName)+":"+Stamp(m.FileName)+":"+m.RootItem.InstanceGuid)));}
  public static string SourceKey(ModelItem item){var m=item.Model;return Hash(PathKey(m==null?"":m.FileName)+"|"+Application.ActiveDocument.Models.CreateIndexPath(item).First());}
  static string ExternalId(ModelItem item){
   foreach(var category in item.PropertyCategories)foreach(var p in category.Properties){string name=(p.Name+" "+p.DisplayName).Replace(" ","").Replace("_","").ToLowerInvariant();if(!name.Contains("uniqueid")&&!name.Contains("ifcguid"))continue;if(!p.Value.IsDisplayString&&!p.Value.IsIdentifierString)continue;string value=(p.Value.IsIdentifierString?p.Value.ToIdentifierString():p.Value.ToDisplayString()).Trim();if(value.Length>=20&&value.Length<=128)return value;}
   return item.InstanceGuid==Guid.Empty?null:item.InstanceGuid.ToString();
  }
  static string Signature(ModelItem item){return Hash(item.InstanceGuid+"|"+item.ClassName+"|"+item.DisplayName+"|"+ExternalId(item));}
  public static ElementRef Describe(Document d,ModelItem item){return new ElementRef{path=d.Models.CreateIndexPath(item).ToArray(),guid=item.InstanceGuid.ToString(),signature=Signature(item),sourceKey=SourceKey(item),externalId=ExternalId(item),name=item.DisplayName,identities=Identities(item)};}
  public static ElementRef Identity(Document d,ModelItem item){var result=Describe(d,item);foreach(var c in item.PropertyCategories)foreach(var p in c.Properties){if((p.Value.IsDisplayString||p.Value.IsIdentifierString)&&(p.Value.IsIdentifierString?p.Value.ToIdentifierString():p.Value.ToDisplayString()).Trim()==result.externalId){result.category=c.Name;result.property=p.Name;result.identifier=p.Value.IsIdentifierString;return result;}}return result;}
  public static SelectionPacket Find(Document d,FindSelectionRequest request){
   if(request==null||request.items==null||request.items.Length>64)throw new Exception("Invalid element lookup.");var result=new List<ElementRef>();
   foreach(var q in request.items){if(q!=null&&q.identities!=null){if(q.identities.Length==0||q.identities.Length>16||q.identities.Any(x=>String.IsNullOrEmpty(x)||x.Length>132||(!x.StartsWith("ifc:")&&!x.StartsWith("uid:"))))throw new Exception("No supported shared element identity. Destination selection was not changed.");var matchesAuto=q.identities.Where(x=>x.StartsWith("uid:")).SelectMany(x=>FindIdentity(d,x)).Distinct().Take(2).ToArray();if(matchesAuto.Length==0)matchesAuto=q.identities.Where(x=>x.StartsWith("ifc:")).SelectMany(x=>FindIdentity(d,x)).Distinct().Take(2).ToArray();if(matchesAuto.Length!=1)throw new Exception(matchesAuto.Length==0?"Element has no matching IFC GUID or UniqueId in this Navisworks session.":"Element identity occurs more than once in Navisworks. Choose a session with a unique counterpart.");result.Add(Identity(d,matchesAuto[0]));continue;}
    if(q==null||String.IsNullOrEmpty(q.externalId)||q.externalId.Length>128||String.IsNullOrEmpty(q.category)||String.IsNullOrEmpty(q.property)||q.category.Length>256||q.property.Length>256)throw new Exception("No supported shared element identity.");
    var roots=d.Models.Select(m=>m.RootItem).Where(r=>SourceKey(r)==q.sourceKey).ToArray();if(roots.Length!=1)throw new Exception("Source model is missing or ambiguous.");
    var search=new Search();search.Selection.CopyFrom(roots);search.SearchConditions.Add(SearchCondition.HasPropertyByName(q.category,q.property).EqualValue(q.identifier?VariantData.FromIdentifierString(q.externalId):VariantData.FromDisplayString(q.externalId)));
    var matches=search.FindAll(d,false).Where(m=>SourceKey(m)==q.sourceKey&&ExternalId(m)==q.externalId).Take(2).ToArray();if(matches.Length!=1)throw new Exception("Element has no unique match. Link the selected pair explicitly.");result.Add(Identity(d,matches[0]));
   }return new SelectionPacket{items=result.ToArray(),revision=Revision(d)};
  }
  public static SelectionPacket Read(Document d){var items=d.CurrentSelection.SelectedItems;if(items.Count>64)throw new Exception("Select no more than 64 elements for transfer.");return new SelectionPacket{items=items.Select(SelectionOwner).Distinct().Select(i=>Identity(d,i)).ToArray(),revision=Revision(d)};}
  public static void Apply(Document d,SelectionPacket packet){
   if(packet==null||packet.items==null||packet.items.Length>64)throw new Exception("Invalid selection packet.");if(packet.revision!=Revision(d))throw new Exception("Model revision changed. Link this model again.");var found=new ModelItemCollection();
   foreach(var item in packet.items){if(item==null||item.path==null||item.path.Length==0||item.path.Length>128||item.path.Any(x=>x<0))throw new Exception("Invalid element path.");var match=d.Models.ResolveIndexPath(item.path);if(match==null||match.InstanceGuid.ToString()!=item.guid||Signature(match)!=item.signature||SourceKey(match)!=item.sourceKey)throw new Exception("Element identity changed. Link this element again.");found.Add(match);}
   d.CurrentSelection.CopyFrom(found);
  }
 }
}
