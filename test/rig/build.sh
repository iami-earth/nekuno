set -e; cd "$(dirname "$0")/../.."; AJ=/home/claude/sable/android-platforms/android-35/android.jar; ASM=/opt/gradle/lib/asm-9.8.jar; O=/tmp/rig; rm -rf $O; mkdir -p $O/m $O/f $O/a
javac -cp $ASM -d $O/m test/rig/Mock.java 2>&1 | grep -v Note || true; java -cp $ASM:$O/m Mock $AJ $O/mock.jar; mkdir -p $O/gen/rig; python3 test/rig/rig/Mk.py $AJ $O/gen/rig/Set0.java
javac -nowarn -cp $O/mock.jar -d $O/f $(find test/rig/android test/rig/org test/rig/rig -name '*.java') $O/gen/rig/Set0.java 2>&1 | grep -v -E "^Note|warning" || true
cp -r build/classes/. $O/a/ && javac -nowarn -cp $O/a:$O/f:$O/mock.jar -d $O/a test/rig/Rig.java 2>&1 | grep -v -E '^Note|warning' || true; ls $O/a/app/nekuno | wc -l
