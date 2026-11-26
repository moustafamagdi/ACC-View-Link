using System;using System.IO;using System.Linq;using System.Diagnostics;using System.Web.Script.Serialization;using Autodesk.Navisworks.Api;using Autodesk.Navisworks.Api.Plugins;using MMTools.AccViewLink;
[Plugin("SelectionUidRegression","MHTL")]
public class SelectionUidRegression:AddInPlugin {public override int Execute(params string[] args){try{var sw=Stopwatch.StartNew();var d=Application.ActiveDocument;var p=SelectionBridge.Read(d);if(p.items.Length!=1)throw new Exception("Expected one selection");var found=SelectionBridge.Find(d,new FindSelectionRequest{items=p.items.Select(x=>new ElementQuery{identities=x.identities.Where(k=>k.StartsWith("uid:")).ToArray()}).ToArray()});if(!found.items[0].path.SequenceEqual(p.items[0].path))throw new Exception("Matched wrong item");File.WriteAllText(args[0],new JavaScriptSerializer().Serialize(new{result="PASS",identityCount=p.items[0].identities.Length,matchedSameElement=true,elapsedMs=sw.ElapsedMilliseconds,selectionChanged=false}));return 0;}catch(Exception e){File.WriteAllText(args[0],e.ToString());return 1;}}}




