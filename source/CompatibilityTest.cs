using System;using System.IO;using System.Linq;using System.Text;using System.Reflection;using Autodesk.Navisworks.Api;using Autodesk.Navisworks.Api.Plugins;using MMTools.AccViewLink;
[Plugin("MMTools.CompatibilityTest","MHTL")]public class CompatibilityTest:AddInPlugin{
 static LinkServer server;
 public override int Execute(params string[] args){var doc=Application.ActiveDocument;var log=new StringBuilder();try{
  log.AppendLine("Navisworks API="+typeof(Viewpoint).Assembly.GetName().Version+" PID="+System.Diagnostics.Process.GetCurrentProcess().Id);double scale=UnitConversion.ScaleFactor(doc.Units,Units.Meters);
  for(int i=0;i<32;i++){
   string json=LinkServer.Json.Serialize(new{Type="ClipPlaneSet",Version=1,Enabled=true,OrientedBox=new{Type="OrientedBox3D",Version=1,Box=new[]{new[]{2441000.0,9075000,1900},new[]{2441012.0,9075025,1935}},Rotation=new[]{i*2.0,i*1.5,i*3.0}}});doc.ActiveView.SetClippingPlanes(json);
   var p=SectionTransfer.Read(doc.CurrentViewpoint.Value,scale);
#if !LEGACY_SECTION
   Equal(p,LegacySectionTransfer.Read(doc.CurrentViewpoint.Value,scale));LegacySectionTransfer.Apply(doc.CurrentViewpoint.Value,p,1/scale);Equal(p,SectionTransfer.Read(doc.CurrentViewpoint.Value,scale));
#endif
   var v=doc.CurrentViewpoint.CreateCopy();SectionTransfer.Apply(v,p,1/scale);
#if !LEGACY_SECTION
   doc.CurrentViewpoint.CopyFrom(v);
#endif
   var after=SectionTransfer.Read(doc.CurrentViewpoint.Value,scale);Equal(p,after);
   if(!doc.ActiveView.GetClippingPlanes().Contains("OrientedBox"))throw new Exception("Box mode lost");
  }log.AppendLine("PASS: 32 rotated native boxes with large coordinates, round-trip planes and Box mode.");
  var single=new SectionPacket{planes=new[]{new[]{1.0,0,0,-20.0}}};var copy=doc.CurrentViewpoint.CreateCopy();SectionTransfer.Apply(copy,single,1/scale);
#if !LEGACY_SECTION
  doc.CurrentViewpoint.CopyFrom(copy);
#endif
  log.AppendLine("Single-plane JSON: "+doc.ActiveView.GetClippingPlanes());Equal(single,SectionTransfer.Read(doc.CurrentViewpoint.Value,scale));
  SectionTransfer.Apply(copy,new SectionPacket{planes=new double[0][]},1/scale);
#if !LEGACY_SECTION
  doc.CurrentViewpoint.CopyFrom(copy);
#endif
  if(SectionTransfer.Read(doc.CurrentViewpoint.Value,scale).planes.Length!=0)throw new Exception("Clipping did not clear");
  log.AppendLine("PASS: plane transfer and clearing clipping.");
  server=new LinkServer();var apply=typeof(LinkServer).GetMethod("ApplyCamera",BindingFlags.Instance|BindingFlags.NonPublic);var read=typeof(LinkServer).GetMethod("ReadCamera",BindingFlags.Instance|BindingFlags.NonPublic);
  foreach(bool ortho in new[]{false,true}){var p=new CameraPacket{schema="mht-acc-camera-1",eye=new[]{1.0,2,3},target=new[]{4.0,5,6},up=new[]{0.0,0,1},orthographic=ortho,height=12,fov=50,section=new SectionPacket{planes=new double[0][]}};apply.Invoke(server,new object[]{p,false});var actual=(CameraPacket)read.Invoke(server,null);if(actual.orthographic!=ortho||Math.Abs((ortho?actual.height:actual.fov)-(ortho?12:50))>1e-7)throw new Exception("Projection mismatch");}log.AppendLine("PASS: perspective and orthographic camera transfer.");
  var selected=doc.CurrentSelection.SelectedItems.ToArray();var testItem=doc.Models.RootItemDescendantsAndSelf.First(i=>i.HasGeometry);doc.CurrentSelection.CopyFrom(new[]{testItem});
  var selection=SelectionBridge.Read(doc);var expectedItem=doc.Models.ResolveIndexPath(selection.items[0].path);if(selection.items.Length!=1)throw new Exception("Selection read failed");doc.CurrentSelection.Clear();SelectionBridge.Apply(doc,selection);if(!doc.CurrentSelection.SelectedItems.Contains(expectedItem))throw new Exception("Selection resolve failed");
  var bad=LinkServer.Json.Deserialize<SelectionPacket>(LinkServer.Json.Serialize(selection));bad.items[0].signature="changed";bool rejected=false;try{SelectionBridge.Apply(doc,bad);}catch{rejected=true;}if(!rejected||!doc.CurrentSelection.SelectedItems.Contains(expectedItem))throw new Exception("Stale identity changed selection");
  bad=LinkServer.Json.Deserialize<SelectionPacket>(LinkServer.Json.Serialize(selection));bad.revision="changed";rejected=false;try{SelectionBridge.Apply(doc,bad);}catch{rejected=true;}if(!rejected)throw new Exception("Stale revision accepted");
  SelectionBridge.Apply(doc,new SelectionPacket{revision=selection.revision,items=new ElementRef[0]});if(doc.CurrentSelection.SelectedItems.Count!=0)throw new Exception("Selection clear failed");doc.CurrentSelection.CopyFrom(selected);
  bool missing=false;try{SelectionBridge.Find(doc,new FindSelectionRequest{items=new[]{new ElementQuery{identities=new[]{"ifc:missing-identity-for-native-test"}}}});}catch(Exception e){missing=e.Message.Contains("no matching");}if(!missing)throw new Exception("Automatic missing-identity lookup failed");log.AppendLine("PASS: native selection identity round-trip, clear, atomic stale-identity rejection, revision guard and automatic missing-identity lookup.");
  server.Start();log.AppendLine("SERVER_PORT="+server.Port);return 0;
 }catch(Exception e){log.AppendLine("FAIL: "+e);return 1;}finally{File.WriteAllText(args[0],log.ToString());}}
 static void Equal(SectionPacket a,SectionPacket b){if(a.planes.Length!=b.planes.Length||a.planes.Any(p=>!b.planes.Any(q=>p.Zip(q,(x,y)=>Math.Abs(x-y)).Max()<1e-6)))throw new Exception("Section mismatch");}}
