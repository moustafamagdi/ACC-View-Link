using System;
using System.Linq;
using System.Collections.Generic;
using Autodesk.Navisworks.Api;
namespace MMTools.AccViewLink {
 public sealed class SectionPacket { public double[][] planes; }
 // World meters, outward normals; retain n dot position + d <= 0.
 public static class SectionTransfer {
  static readonly System.Web.Script.Serialization.JavaScriptSerializer Json=new System.Web.Script.Serialization.JavaScriptSerializer();
  static double[] Vector(object o){return ((System.Collections.IEnumerable)o).Cast<object>().Select(Convert.ToDouble).ToArray();}
  public static SectionPacket Read(Viewpoint ignored,double scale) {
   var d=(Dictionary<string,object>)Json.DeserializeObject(Application.ActiveDocument.ActiveView.GetClippingPlanes());var planes=new List<double[]>();
   if(d.ContainsKey("Enabled")&&Convert.ToBoolean(d["Enabled"])){
    if(d.ContainsKey("OrientedBox")){
     var box=(Dictionary<string,object>)d["OrientedBox"];var corners=((System.Collections.IEnumerable)box["Box"]).Cast<object>().Select(Vector).ToArray();var angles=Vector(box["Rotation"]);
     var rotation=Rotation3D.CreateFromEulerAngles(angles[0]*Math.PI/180,angles[1]*Math.PI/180,angles[2]*Math.PI/180);
     var center=Enumerable.Range(0,3).Select(i=>(corners[0][i]+corners[1][i])*.5*scale).ToArray();var half=Enumerable.Range(0,3).Select(i=>(corners[1][i]-corners[0][i])*.5*scale).ToArray();
     using(var m=new Matrix3(rotation))for(int i=0;i<3;i++)for(int sign=-1;sign<=1;sign+=2){var n=new[]{sign*m.Get(i,0),sign*m.Get(i,1),sign*m.Get(i,2)};planes.Add(new[]{n[0],n[1],n[2],-Dot(n,center)-half[i]});}
    }else if(d.ContainsKey("Planes"))foreach(Dictionary<string,object> plane in (System.Collections.IEnumerable)d["Planes"]){
     if(!Convert.ToBoolean(plane["Enabled"]))continue;var n=Vector(plane["Normal"]);planes.Add(new[]{-n[0],-n[1],-n[2],Convert.ToDouble(plane["Distance"])*scale});
    }
   }return new SectionPacket{planes=planes.ToArray()};
  }
  static void Set(object value){if(!Application.ActiveDocument.ActiveView.TrySetClippingPlanes(Json.Serialize(value)))throw new Exception("Navisworks rejected clipping state.");}
  public static double Dot(double[] a,double[] b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
  public static double[][] Validate(SectionPacket s){
   if(s.planes==null||s.planes.Length>6)throw new Exception("Section must contain zero to six planes.");
   return s.planes.Select(p=>{if(p==null||p.Length!=4||p.Any(x=>double.IsNaN(x)||double.IsInfinity(x)||Math.Abs(x)>1e12))throw new Exception("Invalid section plane.");double l=Math.Sqrt(Dot(p,p));if(l<1e-10)throw new Exception("Invalid section normal.");return p.Select(x=>x/l).ToArray();}).ToArray();
  }
  public static void Apply(Viewpoint v,SectionPacket s,double scale){
   var p=Validate(s);
   if(p.Length==0){Set(new{Type="ClipPlaneSet",Version=1,Enabled=false});return;}
   // Reconstruct a true oriented box when the planes form three perpendicular pairs.
   var axes=new List<double[]>();var halves=new List<double>();var mid=new List<double>();var used=new HashSet<int>();
   if(p.Length==6)for(int i=0;i<6;i++)if(!used.Contains(i)){
    int j=Enumerable.Range(i+1,5-i).FirstOrDefault(k=>!used.Contains(k)&&Math.Sqrt(Enumerable.Range(0,3).Sum(a=>(p[i][a]+p[k][a])*(p[i][a]+p[k][a])))<1e-10);
    if(j<=i||axes.Any(a=>Math.Abs(Dot(a,p[i]))>1e-10))break;
    double half=(-p[i][3]-p[j][3])/2;if(half<=1e-8)break;
    axes.Add(p[i].Take(3).ToArray());halves.Add(half);mid.Add((p[j][3]-p[i][3])/2);used.Add(i);used.Add(j);
   }
   if(axes.Count==3&&used.Count==6){
    double det=axes[0][0]*(axes[1][1]*axes[2][2]-axes[1][2]*axes[2][1])-axes[0][1]*(axes[1][0]*axes[2][2]-axes[1][2]*axes[2][0])+axes[0][2]*(axes[1][0]*axes[2][1]-axes[1][1]*axes[2][0]);
    if(det<0){axes[2]=axes[2].Select(x=>-x).ToArray();mid[2]=-mid[2];}
    double[] center=Enumerable.Range(0,3).Select(k=>Enumerable.Range(0,3).Sum(i=>axes[i][k]*mid[i])*scale).ToArray();
    var lo=new Point3D(center[0]-halves[0]*scale,center[1]-halves[1]*scale,center[2]-halves[2]*scale);var hi=new Point3D(center[0]+halves[0]*scale,center[1]+halves[1]*scale,center[2]+halves[2]*scale);
    double pitch=Math.Asin(Math.Max(-1,Math.Min(1,axes[2][0]))),roll,yaw;
    if(Math.Abs(Math.Cos(pitch))>1e-8){roll=Math.Atan2(-axes[2][1],axes[2][2]);yaw=Math.Atan2(-axes[1][0],axes[0][0]);}else{yaw=0;roll=Math.Atan2(axes[1][2],axes[1][1]);}
    Set(new{Type="ClipPlaneSet",Version=1,Enabled=true,OrientedBox=new{Type="OrientedBox3D",Version=1,Box=new[]{new[]{lo.X,lo.Y,lo.Z},new[]{hi.X,hi.Y,hi.Z}},Rotation=new[]{roll*180/Math.PI,pitch*180/Math.PI,yaw*180/Math.PI}}});
   }else{
    Set(new{Type="ClipPlaneSet",Version=1,Enabled=true,Planes=p.Select(q=>new{Type="ClipPlane",Version=1,Enabled=true,Normal=new[]{-q[0],-q[1],-q[2]},Distance=q[3]*scale}).ToArray()});
   }
  }
 }
}
