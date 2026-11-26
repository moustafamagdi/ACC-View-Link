using System;using System.IO;using System.Linq;using System.Text;using System.Security.Cryptography;using System.Collections.Generic;using Autodesk.Navisworks.Api;
namespace MMTools.AccViewLink {
 public sealed class ElementRef {public int[] path;public string guid,signature,sourceKey,externalId,name,category,property;public bool identifier;}
 public sealed class ElementQuery {public string sourceKey,externalId,category,property;public bool identifier;}
 public sealed class FindSelectionRequest {public ElementQuery[] items;}
 public sealed class SelectionPacket {public ElementRef[] items;public string revision;}
 public static class SelectionBridge {
  public static string Hash(string s){using(var sha=SHA256.Create())return BitConverter.ToString(sha.ComputeHash(Encoding.UTF8.GetBytes(s??""))).Replace("-","").ToLowerInvariant();}
  static string PathKey(string s){return (s??"").Trim().ToUpperInvariant();}
  public static string DocumentKey(Document d){if(d==null||d.IsClear)return "";return Hash(PathKey(d.FileName)+"|"+String.Join("|",d.Models.Select(m=>PathKey(m.FileName)).OrderBy(x=>x)));}
  static string Stamp(string p){try{var f=new FileInfo(p);return f.Exists?f.Length+":"+f.LastWriteTimeUtc.Ticks:"missing";}catch{return "unavailable";}}
  static Document revisionDocument;static string cachedRevision;
  public static void Invalidate(){revisionDocument=null;cachedRevision=null;}
  public static string Revision(Document d){if(d==revisionDocument&&cachedRevision!=null)return cachedRevision;revisionDocument=d;cachedRevision=ComputeRevision(d);return cachedRevision;}
  static string ComputeRevision(Document d){if(d==null||d.IsClear)return "";return Hash(DocumentKey(d)+"|"+Stamp(d.FileName)+"|"+String.Join("|",d.Models.Select(m=>PathKey(m.FileName)+":"+Stamp(m.FileName)+":"+m.RootItem.InstanceGuid)));}
  public static string SourceKey(ModelItem item){var m=item.Model;return Hash(PathKey(m==null?"":m.FileName)+"|"+Application.ActiveDocument.Models.CreateIndexPath(item).First());}
  static string ExternalId(ModelItem item){
   foreach(var category in item.PropertyCategories)foreach(var p in category.Properties){string name=(p.Name+" "+p.DisplayName).Replace(" ","").Replace("_","").ToLowerInvariant();if(!name.Contains("uniqueid")&&!name.Contains("ifcguid"))continue;if(!p.Value.IsDisplayString&&!p.Value.IsIdentifierString)continue;string value=(p.Value.IsIdentifierString?p.Value.ToIdentifierString():p.Value.ToDisplayString()).Trim();if(value.Length>=20&&value.Length<=128)return value;}
   return item.InstanceGuid==Guid.Empty?null:item.InstanceGuid.ToString();
  }
  static string Signature(ModelItem item){return Hash(item.InstanceGuid+"|"+item.ClassName+"|"+item.DisplayName+"|"+ExternalId(item));}
  public static ElementRef Describe(Document d,ModelItem item){return new ElementRef{path=d.Models.CreateIndexPath(item).ToArray(),guid=item.InstanceGuid.ToString(),signature=Signature(item),sourceKey=SourceKey(item),externalId=ExternalId(item),name=item.DisplayName};}
  public static ElementRef Identity(Document d,ModelItem item){var result=Describe(d,item);foreach(var c in item.PropertyCategories)foreach(var p in c.Properties){if((p.Value.IsDisplayString||p.Value.IsIdentifierString)&&(p.Value.IsIdentifierString?p.Value.ToIdentifierString():p.Value.ToDisplayString()).Trim()==result.externalId){result.category=c.Name;result.property=p.Name;result.identifier=p.Value.IsIdentifierString;return result;}}return result;}
  public static SelectionPacket Find(Document d,FindSelectionRequest request){
   if(request==null||request.items==null||request.items.Length>64)throw new Exception("Invalid element lookup.");var result=new List<ElementRef>();
   foreach(var q in request.items){if(q==null||String.IsNullOrEmpty(q.externalId)||q.externalId.Length>128||String.IsNullOrEmpty(q.category)||String.IsNullOrEmpty(q.property)||q.category.Length>256||q.property.Length>256)throw new Exception("Link a matching element pair first.");
    var roots=d.Models.Select(m=>m.RootItem).Where(r=>SourceKey(r)==q.sourceKey).ToArray();if(roots.Length!=1)throw new Exception("Source model is missing or ambiguous.");
    var search=new Search();search.Selection.CopyFrom(roots);search.SearchConditions.Add(SearchCondition.HasPropertyByName(q.category,q.property).EqualValue(q.identifier?VariantData.FromIdentifierString(q.externalId):VariantData.FromDisplayString(q.externalId)));
    var matches=search.FindAll(d,false).Where(m=>SourceKey(m)==q.sourceKey&&ExternalId(m)==q.externalId).Take(2).ToArray();if(matches.Length!=1)throw new Exception("Element has no unique match. Link the selected pair explicitly.");result.Add(Identity(d,matches[0]));
   }return new SelectionPacket{items=result.ToArray(),revision=Revision(d)};
  }
  public static SelectionPacket Read(Document d){var items=d.CurrentSelection.SelectedItems;if(items.Count>64)throw new Exception("Select no more than 64 elements for transfer.");return new SelectionPacket{items=items.Select(i=>Identity(d,i)).ToArray(),revision=Revision(d)};}
  public static void Apply(Document d,SelectionPacket packet){
   if(packet==null||packet.items==null||packet.items.Length>64)throw new Exception("Invalid selection packet.");if(packet.revision!=Revision(d))throw new Exception("Model revision changed. Link this model again.");var found=new ModelItemCollection();
   foreach(var item in packet.items){if(item==null||item.path==null||item.path.Length==0||item.path.Length>128||item.path.Any(x=>x<0))throw new Exception("Invalid element path.");var match=d.Models.ResolveIndexPath(item.path);if(match==null||match.InstanceGuid.ToString()!=item.guid||Signature(match)!=item.signature||SourceKey(match)!=item.sourceKey)throw new Exception("Element identity changed. Link this element again.");found.Add(match);}
   d.CurrentSelection.CopyFrom(found);
  }
 }
}
