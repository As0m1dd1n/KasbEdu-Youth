from rest_framework.generics import ListAPIView

from apps.accounts.models import User
from apps.accounts.permissions import HasRole
from apps.audit.models import AuditLog
from apps.audit.serializers import AuditLogSerializer


class AuditLogListView(ListAPIView):
    queryset = AuditLog.objects.select_related("actor")
    serializer_class = AuditLogSerializer
    permission_classes = [HasRole(User.Role.SUPERADMIN)]

    def get_queryset(self):
        qs = super().get_queryset()
        object_type = self.request.query_params.get("object_type")
        if object_type:
            qs = qs.filter(object_type=object_type)
        return qs
