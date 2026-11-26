using System;
using System.Linq;
namespace MMTools.AccViewLink {
 public static class CameraComparison {
  static bool Near(double[] a,double[] b,double tolerance){return a!=null&&b!=null&&a.Length==b.Length&&a.Zip(b,(x,y)=>Math.Abs(x-y)).All(x=>x<tolerance);}
  static double[] Direction(CameraPacket p){var d=p.target.Zip(p.eye,(x,y)=>x-y).ToArray();double l=Math.Sqrt(d.Sum(x=>x*x));return d.Select(x=>x/l).ToArray();}
  public static bool Same(CameraPacket a,CameraPacket b){
   if(a.orthographic!=b.orthographic||!Near(a.target,b.target,1e-5)||!Near(a.up,b.up,1e-7))return false;
   if(a.orthographic){if(Math.Abs(a.height-b.height)>Math.Max(1e-6,a.height*1e-8)||!Near(Direction(a),Direction(b),1e-7))return false;}
   else if(Math.Abs(a.fov-b.fov)>1e-6||!Near(a.eye,b.eye,1e-5))return false;
   if(a.section==null)return true;if(b.section==null)return false;
   var ap=SectionTransfer.Validate(a.section);var bp=SectionTransfer.Validate(b.section);
   return ap.Length==bp.Length&&ap.All(p=>bp.Any(q=>Near(p.Take(3).ToArray(),q.Take(3).ToArray(),1e-7)&&Math.Abs(p[3]-q[3]+Enumerable.Range(0,3).Sum(i=>(p[i]-q[i])*a.target[i]))<1e-5));
  }
 }
}
